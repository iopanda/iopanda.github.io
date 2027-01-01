var e=`---
title: 推理 API 的业务边界：FastAPI 校验、错误语义与健康检查
date: 2026-09-02
category: ai-basics
summary: 说明在模型服务前增加业务 API 的职责，给出 FastAPI 的 schema 校验、HTTP 错误语义、转发实现与下游健康检查。
tags: [model-deployment, fastapi]
keywords: [业务 API, Pydantic 校验, 转发代理, 健康检查, HTTP 状态码]
draft: false
---

vLLM 已能稳定应答，但将其端口直接接入产品，会把输入约束、错误语义、日志脱敏、健康可见性与内部细节耦合五项职责交给每一个客户端。业务 API 在这些需求与模型服务之间建立稳定契约：对外暴露业务形状，对内封装模型协议与部署细节。本节以 FastAPI 实现最小服务，讨论状态码、schema 校验、转发与健康检查，并界定演示实现的适用范围。

## 业务 API 的职责边界

vLLM 对调用方的唯一假设是请求构造合法。符合协议的请求会执行，不符合者按模型服务的默认方式报错。它不约束问题长度，不判断日志是否含隐私，也不感知上游模型版本是否变化。将 vLLM 直接暴露给产品，等于要求每个客户端自行补全五项职责。

| 缺口 | 直接暴露的后果 | 业务 API 的补位 |
|---|---|---|
| 输入约束 | 任意长度与内容直达 GPU，浪费显存与算力 | schema 以 \`Field(min_length=1, max_length=1000)\` 拦截 |
| 错误语义 | 客户端只得到模型服务的原始错误，无法判断可否重试 | 将失败映射为 400、422、503 等明确状态码 |
| 日志脱敏 | 原始请求写入日志，隐私一并落盘 | 在业务层决定记录范围 |
| 健康可见性 | 缺少统一探针，监控只能猜测模型端口 | 提供 \`/health\` 回答当前是否可服务 |
| 内部细节耦合 | 产品硬编码模型 ID、端口与参数，升级需改产品 | 产品只提交问题、接收答案 |

除表内职责外，部署信息的泄漏也需要处理。请求中的 \`Qwen/Qwen2.5-0.5B-Instruct\` 一旦写入产品代码，更换模型就要求产品发版；将其保存在业务 API 的配置中，切换只影响一处。转发多出一跳，但这一跳正是校验、错误映射、日志与健康检查的容身之处。

## HTTP 状态码与错误语义

HTTP 状态码把失败分为调用方问题与服务方问题：2xx 表示请求被接受并完成，4xx 表示请求本身有误，5xx 表示服务端或其依赖不可用。将全部失败返回 200 会消除客户端决定是否重试的依据，也会掩盖依赖故障。

| 状态码 | 含义 | 归属 | 本文场景 | 调用方处理 |
|---|---|---|---|---|
| 200 | 正常完成 | — | \`/health\` 探活成功；\`/ask\` 返回答案 | 解析响应体 |
| 400 | HTTP 请求无法处理 | 调用方 | 请求行或头部不合法，无法构成有效请求 | 修正请求 |
| 422 | 可解析但不符合 schema | 调用方 | JSON 语法错误、问题为空或超过 1000 字、字段缺失或类型错误 | 根据 \`detail\` 修正 |
| 503 | 依赖暂时不可用 | 服务方 | 下游 vLLM 未启动或正在重启 | 稍后以指数退避重试 |

400 与 422 的区分在于失败层次。FastAPI 先解析请求体再执行 Pydantic 校验；无法解析的 JSON 同样触发校验错误，默认返回 422 并在 \`detail\` 中标明 JSON 解码失败，而不是 400。400 通常对应 HTTP 层无法处理的请求。因此在该实现中，字段长度、类型与 JSON 语法错误都应归入 422，客户端依据 \`detail\` 修正请求。

模型答错仍然返回 200。状态码描述传输与处理是否成功，不描述答案内容是否正确。模型产生与事实不符的输出时，HTTP 层仍为成功；503 只表示模型服务作为依赖不可用。答案质量由评测处理，状态码的价值在于自动化决策：4xx 要求修改请求，5xx 要求延迟重试，重试策略与告警阈值由此建立。

## 以 schema 落实产品规则

schema 是调用双方约定的 JSON 结构，规定字段、类型、必填项与取值范围。缺少 schema 时，各客户端自行约定格式，业务逻辑中会出现大量类型检查代码。

Pydantic 以 Python 类型注解声明该约定。\`class Ask(BaseModel): question: str = Field(min_length=1, max_length=1000)\` 要求存在字符串字段 \`question\`，长度在 1 到 1000 之间。FastAPI 在进入处理函数前完成解析与校验：合法请求构造 \`Ask\` 实例，非法请求直接返回 422 与明细，业务代码不执行。

校验发生在请求到达模型之前，其收益是阻止无效负载进入 GPU：空问题不占用生成步骤，超长输入不占用 KV 缓存。更严格的规则减少浪费，也可能拒绝合法请求，长度上限应由产品语义决定。schema 无法替代身份认证、限流与内容安全：它约束输入的形状，不判断调用者的身份，也不约束模型输出的内容。

## 转发实现与超时映射

转发路径为产品客户端 → FastAPI（httpx）→ vLLM → 原路返回。多一跳的成本换取了统一入口，校验、错误映射、日志与健康检查都位于请求的必经路径。对外，产品只提交 \`{"question": "..."}\`；对内，服务拼装 OpenAI 兼容的 chat payload，固定模型 ID、\`temperature=0\` 与 \`max_tokens=160\`，再抽取 \`choices[0].message.content\`，封装为 \`{"answer": ...}\`。产品不接触模型协议，协议变化只影响这一层。

\`\`\`bash
pip install fastapi "uvicorn[standard]" httpx
\`\`\`

\`\`\`python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import httpx

app = FastAPI(title="Course Assistant")
VLLM = "http://127.0.0.1:8000/v1/chat/completions"
class Ask(BaseModel):
    question: str = Field(min_length=1, max_length=1000)

@app.get("/health")
async def health():
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            r = await client.get("http://127.0.0.1:8000/v1/models")
            r.raise_for_status()
        return {"status":"ok"}
    except httpx.HTTPError:
        raise HTTPException(503, "model service unavailable")

@app.post("/ask")
async def ask(body: Ask):
    payload = {"model":"Qwen/Qwen2.5-0.5B-Instruct", "messages":[{"role":"user","content":body.question}], "temperature":0, "max_tokens":160}
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(VLLM, json=payload); r.raise_for_status()
        return {"answer": r.json()["choices"][0]["message"]["content"]}
    except httpx.HTTPError:
        raise HTTPException(503, "model service unavailable")
\`\`\`

\`Ask\` 的 \`Field\` 拦截空串与超长（422），\`/ask\` 完成业务形状与 chat payload 的转换及内容抽取，\`/health\` 探测下游。先按上一章启动 vLLM，再执行 \`uvicorn finetune.src.api:app --host 127.0.0.1 --port 8080\`，访问 \`http://127.0.0.1:8080/docs\`，或请求 \`/health\` 与 \`/ask\`。\`/health\` 使用 3 秒超时以快速失败，\`/ask\` 使用 60 秒以容纳完整生成；\`raise_for_status()\` 将上游非 2xx 转为异常并统一映射为 503，使客户端只看到业务 API 的错误语义。

FastAPI 由 \`Ask\` 的声明生成 OpenAPI 文档，schema 即契约文档。监听地址方面，\`--host 127.0.0.1\` 使服务仅在本机回环可达；改为 \`0.0.0.0\` 后，局域网内主机均可访问这个无认证端口。

## 健康检查与演示边界

\`/health\` 回答当前能否服务新请求，为负载均衡、监控与编排系统提供统一探针。缺少该探针时，平台只能依据端口连通性判断存活，而端口连通可能只说明 uvicorn 运行、vLLM 已停止。因此健康检查实际访问下游的 \`/v1/models\`，设置 3 秒超时，成功返回 \`{"status":"ok"}\`，失败抛出 503。始终返回 ok 的健康检查会掩盖依赖故障。选择 \`/v1/models\` 而非生成接口，是因为探活需要低成本且无副作用。

健康检查不回答模型质量、响应速度与剩余容量。健康服务仍可能输出错误答案或慢到超时；它只承诺依赖可达，不承诺性能合格。

| 现象 | 处理 | 原因 |
|---|---|---|
| \`/docs\` 无法打开 | 确认 uvicorn 进程运行、端口未冲突 | 服务未启动或端口占用 |
| \`/health\` 返回 503 | 启动 vLLM，核对它监听 8000 | 健康检查实际探测了依赖 |
| \`/ask\` 返回 422 | 查看 \`detail\`，区分 JSON 解码错误与字段校验错误 | 请求体不是合法 JSON 或不符合 schema |
| 返回 400 | 检查请求方法与头部 | HTTP 层请求无法处理 |
| curl 长时间无响应 | 增加 \`--max-time\`，查看 vLLM 日志 | 转发耗时较长，或模型服务阻塞 |
| 空字符串被接受 | 检查是否缺少 \`min_length=1\` | 校验规则未生效 |

将 health 的 200、正常 \`/ask\`、空 question 的 422 以及关闭 vLLM 后 health 的 503 写入 \`reports/api-smoke-test.md\`。各状态符合定义且服务只监听 \`127.0.0.1\`，即通过验收。

演示 API 没有认证、没有限流、日志未脱敏，错误可能包含内部细节，仅适合本地学习。直接暴露公网等于开放 GPU 与模型使用权，并可能被用作跳板。补齐认证、TLS、密钥与权限属于部署章节；在此之前，需要测量服务在真实请求形状下的承载能力，这是下一章的内容。
`;export{e as default};
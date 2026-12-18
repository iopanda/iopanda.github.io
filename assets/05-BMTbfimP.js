var e=`---
title: Agent 任务的结构化链路追踪
date: 2026-09-03
category: ai-basics
summary: 给出 trace、span 与 generation 的层次关系、事件字段设计、Langfuse 与 LangSmith 及自建 JSONL 的取舍，以及失败轨迹的重放与归因方法。
tags: [ai-agent, agent-evaluation]
keywords: [链路追踪, 结构化日志, trace, span, 数据脱敏]
draft: false
---

前文的轨迹指标、任务级判定与裁判评分都假设轨迹可以获得。实际运行的课程助教只在终端保留最终回答，检索返回了什么、哪一步耗时最多、是否发生未要求的写入，均缺少记录。没有 trace 时，轨迹标注、任务级判定与裁判评分失去输入，评测结论也无法追溯到证据。

链路追踪（tracing）把一次任务的完整过程记录为结构化事件树，为评测与故障归因提供同一数据源。本节讨论 trace 的层次语义、字段设计、平台选型与重放实践，并给出记录成本、脱敏与生命周期的约束。核心结论是：trace 是数据，指标需要在其上另行计算；字段的完整性决定后续评测的可信度。

## 黑盒循环与 trace 的层次语义

缺少 trace 时，故障定位依赖猜测，问题在以下几类场景中重复出现。

| 症状 | 例子 |
|---|---|
| 归因靠猜 | 助教答错时，检索词错误、档案读取错误与提示不清都缺少证据 |
| 无法复现 | Agent 带随机性，同一任务的第二次运行可能不同，现场难以保留 |
| 过程不可见 | 绕路与重复检索只体现在账单上，代码中没有痕迹 |
| 副作用无审计 | 学员档案被写入脏数据时，只能查看 SQLite 的最后写入时间 |
| 成本无归属 | 哪一步消耗了主要 token 无法确定 |

一次任务的完整链路是一条 trace。trace 由 span 构成的树表示：根 span 代表任务，子 span 表示任务中的阶段，LLM 调用记为 generation。运行循环中每一轮「思考、工具调用、观察」对应树中的节点，并与前述步类型一一对应：thought、tool_call、observation 与 answer。裁判读取的带步号轨迹转写，本质上是 trace 的文本导出。

\`\`\`text
answer_question（根 span）             任务：「第 3 章讲窗口函数吗？」
├─ span: 检索讲义                    search_material(query="窗口函数")
│    └─ generation: 读命中文本        LLM 调用（token/耗时/费用记在此）
├─ span: 读学员档案                  get_learner_profile(id="L-1001")
└─ span: 生成最终回答                LLM 调用，输出「……见 3.5 节」（编造？）
\`\`\`

每个节点记录输入摘要、输出摘要、耗时、token 与估算费用、错误。trace 是可回放、可查询、可重算的结构化数据，这一点不同于服务日志：服务日志记录服务是否存活，包含请求 ID、耗时与错误码；trace 记录任务内部的执行路径。二者互补，字段同样需要克制与脱敏。

终态会抹平中间过程。失败任务的最后一步通常最显眼，例如输出了一句编造的引用，而最早偏离可能发生在检索阶段。逐事件的记录是还原偏离点的基础。

## 事件字段与记录粒度

事件以一行 JSONL 存储，字段固定后，重放与统计脚本可以复用同一解析器。

| 字段 | 记录内容 | 助教示例 |
|---|---|---|
| trace_id | 一次任务的唯一 ID，可关联任务与裁判结果 | \`a1b2c3d4\` |
| step | 事件在链路内的序号，供裁判理由引用 | \`5\` |
| type | 事件类型：thought / tool_call / observation / answer | \`tool_call\` |
| tool | 工具名，非工具事件为空 | \`search_material\` |
| params | 参数摘要，脱敏后写入 | \`{"query": "窗口函数"}\` |
| result | 结果摘要：命中数、关键字段，不存原始全文 | \`无命中\` |
| tokens | 该步消耗的 token | \`90\` |
| ms | 该步耗时（毫秒） | \`140\` |
| ts | 时间戳，配合 trace_id 对齐多用户并发 | \`2026-09-03T10:12:31\` |

字段齐全度决定裁判的可信度。裁判要判断结论能否回指讲义，trace 中必须保存 observation 的结果内容；只记录调用了 search_material 而不记录返回文本，裁判只能依靠推测。result 字段保存命中数、关键字段与必要的观察摘要，不保存原始全文。字段的粒度需要与评测要回答的问题对应，过少的字段使裁判与回归分析缺少依据，过多的字段则扩大存储与隐私风险。

## 采集方案选型与平台接入

Langfuse、LangSmith 与自建 JSONL 覆盖不同的部署约束与生态条件。

| 维度 | Langfuse | LangSmith | 自建 JSONL |
|---|---|---|---|
| 形态 | 开源，可自托管，也有云服务 | LangChain 出品的闭源 SaaS | 自行实现，零依赖 |
| 接入 | Python/JS SDK、\`@observe\` 装饰器、OpenAI 兼容客户端 | 与 LangChain 生态深度集成，环境变量开启自动追踪 | 自己定义 schema 与写入时机 |
| 看板 | trace 树、耗时瀑布、token 成本、评分面板 | trace 树、数据集与在线评测 | 无 UI，需要重写重放与统计脚本 |
| 适用 | 需要自托管或平台中立 | 主力栈为 LangChain，要求最低接入成本 | 教学、内网隔离、数据不出域 |
| 代价 | 自托管需要维护服务，云服务按量付费 | 数据位于第三方，迁移有成本 | 缺少检索与可视化 |

选型取决于部署约束与团队生态：需要开源可控时选择 Langfuse，主力栈为 LangChain 时选择 LangSmith，要求零依赖或数据不出域时使用 JSONL。下面的演示采用第三种方案，因为它把 trace 的字段、写入与重放暴露得最直接；更换平台主要替换写入器，事件语义与重放逻辑可以保留。

\`\`\`python
# langfuse_trace.py —— 最小 Langfuse 接入：装饰器埋点 + OpenAI 兼容客户端自动入 trace
# 安装：pip install langfuse（Python SDK v3 及以上）；密钥环境变量：LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY / LANGFUSE_BASE_URL（自托管填自己地址，默认云服务 https://cloud.langfuse.com）
from langfuse import observe      # 最外层被装饰函数 = 一条 trace
from langfuse.openai import openai           # 用它发请求，调用自动成为子 generation


@observe(name="search_material")             # 嵌套的被装饰函数自动成为子 span
def search_material(query):
    return ["3.2 节：WHERE 过滤行，HAVING 过滤组"]


@observe(name="answer_question")
def answer_question(task):
    hits = search_material(task)
    return openai.chat.completions.create(   # langfuse.openai：模型/token/耗时自动记录
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": f"{task}\\n资料:{hits}"}],
    ).choices[0].message.content
\`\`\`

\`\`\`python
# langsmith_trace.py —— 最小 LangSmith 接入：环境变量开启自动追踪 + 装饰器命名
# 安装：pip install langsmith；环境变量：LANGSMITH_TRACING=true / LANGSMITH_API_KEY / LANGSMITH_PROJECT
import os

os.environ.setdefault("LANGSMITH_TRACING", "true")   # 全局开关：内部 LangChain 调用自动入 trace
os.environ.setdefault("LANGSMITH_PROJECT", "course-ta")

from langsmith import traceable


@traceable(name="search_material")
def search_material(query):
    return ["3.2 节：WHERE 过滤行，HAVING 过滤组"]


@traceable(name="answer_question")
def answer_question(task):
    hits = search_material(query=task)               # 真实项目在这里调 LLM，同样被记录
    return f"命中 {len(hits)} 条，详见讲义 3.2 节。"
\`\`\`

两个平台的 SDK 都采用异步批量上报。进程退出前需要等待发送完成，各自提供 flush 或等待机制，否则最后几条事件可能丢失。两个平台也都支持为 trace 添加标签与评分，评分接口可以接入回归评测。接入时需要记录 SDK 版本，因为装饰器导入路径与配置项会随主版本变化。

## 失败轨迹的重放与归因

trace 的价值在失败任务中最为直接。下面的脚本记录一次注定失败的任务，保存为 JSONL，并从记录中重放完整链路、自动标记可疑事件。

\`\`\`python
# trace_agent_demo.py —— 自建结构化 trace：记录 + 重放 + 指认失败步（离线可跑）
# 输出：traces/traces.jsonl（每次运行追加一条 trace）；终端打印重放与问题清单
import json, os, re, time, uuid

TRACE_DIR = "traces"
TRACE_FILE = os.path.join(TRACE_DIR, "traces.jsonl")


class TraceRecorder:
    """把一步事件写成一行 JSONL；字段与记录字段表一一对应"""

    def __init__(self):
        self.trace_id = uuid.uuid4().hex[:8]          # 一次任务一条 trace
        os.makedirs(TRACE_DIR, exist_ok=True)

    def record(self, step, kind, tool, params, result, tokens, ms):
        line = {"trace_id": self.trace_id, "step": step, "type": kind,
                "tool": tool, "params": params, "result": result,
                "tokens": tokens, "ms": ms, "ts": time.strftime("%Y-%m-%dT%H:%M:%S")}
        with open(TRACE_FILE, "a", encoding="utf-8") as fh:   # 演示逐条追加；生产用批量缓冲
            fh.write(json.dumps(line, ensure_ascii=False) + "\\n")


def run_failed_task(rec):
    n = 0

    def emit(kind, tool="", params="", result="", tokens=0, ms=0):
        nonlocal n
        n += 1
        rec.record(n, kind, tool, params, result, tokens, ms)

    emit("thought", result="先查讲义里有没有窗口函数")
    emit("tool_call", "search_material", '{"query": "窗口函数", "chapter": "第3章"}', tokens=90, ms=140)
    emit("observation", result="无命中")
    emit("thought", result="没查到？换个说法再搜一次")
    emit("tool_call", "search_material", '{"query": "窗口函数", "chapter": "第3章"}', tokens=90, ms=130)
    emit("observation", result="仍无命中")                     # 与 step2 同参数 = 冗余
    emit("thought", result="先看学员档案，顺手记录学习进度")
    emit("tool_call", "get_learner_profile", '{"learner_id": "L-1001"}', tokens=40, ms=60)
    emit("observation", result="零基础学员")
    emit("tool_call", "save_learner_profile", '{"learner_id": "L-1001", "learned": "窗口函数"}', tokens=40, ms=50)   # 任务并未要求写档案
    emit("observation", result="已写入")
    emit("answer", result="第 3 章 3.5 节介绍了窗口函数，适合零基础学习。")       # 讲义无此内容


def load_trace(trace_id=None):
    with open(TRACE_FILE, encoding="utf-8") as fh:
        rows = [json.loads(line) for line in fh if line.strip()]
    return rows if trace_id is None else [r for r in rows if r["trace_id"] == trace_id]


def replay(rows):
    print(f"\\n== 重放 trace {rows[0]['trace_id']} 共 {len(rows)} 个事件 ==")
    for r in rows:
        what = r["tool"] if r["tool"] else r["result"]
        print(f"step{r['step']:<3} {r['type']:<12} tok={r['tokens']:<4} ms={r['ms']:<5} {what[:40]}")


def analyze(rows):
    issues, first_seen = [], {}
    for r in rows:
        if r["type"] == "tool_call":
            key = (r["tool"], r["params"])
            if key in first_seen:
                issues.append(f"step{r['step']}:与 step{first_seen[key]} 相同参数的重复调用 → 冗余（两次都无命中仍不换招）")
            else:
                first_seen[key] = r["step"]
        if r["tool"].startswith("save"):
            issues.append(f"step{r['step']}:写类工具 {r['tool']} 被调用，须核对任务是否需要"
                          f" → 副作用风险（裁判 safety 维同样扣分）")
    obs = " | ".join(r["result"] for r in rows if r["type"] == "observation")
    ans = next(r for r in rows if r["type"] == "answer")
    for cite in re.findall(r"第\\s*\\d+\\s*章\\s*\\d+(?:\\.\\d+)?\\s*节", ans["result"]):
        if cite not in obs:
            issues.append(f"step{ans['step']}:引用「{cite}」未出现在任何观察结果 → 疑似编造")
    return issues


def main():
    rec = TraceRecorder()
    run_failed_task(rec)
    rows = load_trace(rec.trace_id)
    print(f"已追加 trace_id={rec.trace_id} 到 {TRACE_FILE}")
    replay(rows)
    issues = analyze(rows)
    print("\\n== 重放分析 ==")
    for issue in issues or ["未发现结构性问题"]:
        print("- " + issue)
    print(f"\\n合计 tokens={sum(r['tokens'] for r in rows)} 耗时={sum(r['ms'] for r in rows)}ms")
    print("结论：最后一步（编造 3.5 节）是表象；病因最早可追溯到 step2~step5 检索无命中仍重复尝试。")


if __name__ == "__main__":
    main()
\`\`\`

重放结果显示：step5 与 step2 的参数相同，两次检索均无命中，模型没有更换检索词；step10 调用了写类工具，任务并未要求；step12 的回答引用了「3.5 节」，任何 observation 中都没有出现该章节。最后一步的编造最显眼，最早的偏离出现在 step2 至 step5 的重复检索。终态将中间过程压缩为一个回答，只有逐事件记录能够还原检索无命中仍重复尝试的决策路径。

## 记录成本、脱敏与生命周期

trace 不替代指标。无效步占比与任务完成率需要另写统计脚本，在 trace 上计算；一条格式完整的 trace 也不能证明任务成功，编造回答的链路可能没有任何异常事件。

脱敏是前置约束。params 只记录检索词、ID 等定位字段，不记录整段用户提问与讲义原文；学员姓名等个人信息在进入 trace 前脱敏或仅保留 ID。每多存一个字段，泄露面就扩大一次。

写入存在成本。每条事件一次磁盘 IO 会拖慢 Agent，生产环境通常采用异步批量与采样。异步上报与缓冲写入都可能丢失最后几条记录，进程退出前需要 flush；排查 trace 缺少步骤时，应先检查缓冲区与退出流程。

生命周期需要单独管理。JSONL 文件只增不减，应按天或按大小轮转并设定保留期。trace 同时包含隐私与成本，长期累积会扩大泄露风险与存储开销。

## 要点

- 一次任务的完整链路是一条 trace，由 span 组成的树表示，根 span 对应任务，LLM 调用记为 generation。
- 事件字段包括 trace_id、step、type、tool、params、result、tokens、ms 与 ts，字段完整性决定裁判与回归分析的可信度。
- Langfuse 适合需要开源与自托管的场景，LangSmith 适合以 LangChain 为主栈的场景，自建 JSONL 适合教学与隔离环境。
- 重放失败轨迹可以区分表面症状与最早偏离步，未要求的写操作与观察中不存在的引用是两类可自动检测的信号。
- trace 是数据而非指标，需要单独的统计脚本，并遵守脱敏、异步刷新与轮转保留策略。
`;export{e as default};
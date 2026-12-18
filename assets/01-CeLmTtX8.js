var e=`---
title: 函数调用：模型声明与应用执行的分离
date: 2026-09-03
category: ai-basics
summary: 函数调用将工具的调用声明与应用执行分离；本文说明调用闭环、结果回填，以及与 ReAct 文本协议的关系和机制边界。
tags: [ai-agent, tool-use, function-calling]
keywords: [函数调用, 工具调用循环, JSON Schema, 结果回填, ReAct]
draft: false
---

函数调用（function calling）是模型与应用之间的一种接口约定：模型输出将要调用哪些工具、传入哪些参数的结构化声明，应用负责解析该声明、校验参数、执行真实函数，并把执行结果写回上下文。该机制不赋予模型执行能力，其价值在于把「查询意图」变成可执行、可记录、可拒绝的请求。

两个问题常被混同，需要分开理解：模型有能力决定调用什么，但这不等于它能执行；应用能够执行，但具体的工具与参数来自模型。函数调用的设计把这两项职责交给不同主体，在保留模型决策自由度的同时，为应用留下拦截、记录与重试的位置。

## 调用声明的结构

模型收到工具清单后，如果判断需要外部信息，回复中会携带 \`tool_calls\` 数组：

\`\`\`json
{
  "role": "assistant",
  "tool_calls": [
    {
      "id": "call_9f8h2k",
      "type": "function",
      "function": {
        "name": "search_course",
        "arguments": "{\\"module_id\\": \\"3.10.2.4\\"}"
      }
    }
  ]
}
\`\`\`

三个字段承担不同职责。\`name\` 是模型从清单中选定的工具名，应用据此定位真实函数；\`arguments\` 是模型按参数 schema 生成的实参，序列化为 JSON 字符串而非对象，应用须自行解析；\`id\` 是本次调用的唯一标识，应用执行完成后凭它把结果关联回对应的调用。\`type\` 目前取值为 \`function\`，标识调用类型。

从结构化输出的角度看，\`tool_calls\` 是一种专用形态：输出仍受 JSON schema 约束，但接收方是应用代码，而非终端用户。同一套约束机制，在此处服务于机器执行。

## 执行权与应用侧控制

模型是文本生成器，其权重中不存在数据库连接、HTTP 客户端或执行语义，只有对下一个 token 的条件概率分布。若要求模型在回答中直接写出执行结果，输出只能来自参数化知识；「已查询，共六章」与真实查询结果在文本上不可区分，应用也无从验证。幻觉与事实因此被合并进同一段表述，这是最难排查的失效形式。

把执行权留在应用侧可获得四类能力：参数校验、权限与范围限制、调用日志、失败重试。

| 维度 | 模型直接写出结果 | 模型声明 + 应用执行 |
|---|---|---|
| 结果来源 | 无法区分真实与编造 | 可核对、可复现 |
| 出错时 | 模型继续以文本掩饰 | 应用捕获异常并将错误回填 |
| 副作用控制 | 没有拦截点 | 调用前可拦截、可加权限 |
| 审计 | 没有痕迹 | 参数与结果均有日志 |

这些差异的共同点是：模型决策与真实副作用之间存在一段应用可控的代码。模型是否声称完成了动作并不构成证据，真正起约束作用的是能够拒绝该动作的代码路径。

## 调用闭环的四个步骤

闭环包含四个动作：应用在请求中通过 \`tools\` 参数提交每个工具的 JSON schema；模型结合用户问题与工具描述，输出 \`tool_calls\` 或直接给出文本回复；应用解析参数、执行校验并调用真实函数；结果以 \`role\` 为 \`tool\` 的消息追加到上下文，随后再次请求模型，直至其不再产生调用声明。

\`\`\`
① 应用把工具清单（tools，含 schema）随消息发给模型
        │
        ▼
② 模型决策：输出 tool_calls（name + arguments）；不需要工具就直接给文本
        │ 有 tool_calls
        ▼
③ 应用执行：json.loads → 校验 → 调用真实函数
        │
        ▼
④ 结果以 role: "tool" 回填上下文，再请求模型 → 回到 ②
\`\`\`

消息格式另有两个细节。当助手消息包含 \`tool_calls\` 时，其 \`content\` 字段通常为空；单次回复可包含多个 \`tool_calls\`，构成并行调用，应用须逐个执行并逐个回填。\`tool_choice\` 用于控制调用自由度：\`auto\` 由模型自行判断，\`none\` 禁用工具，\`required\` 要求至少调用一次，指定工具名则强制调用该工具。

\`\`\`python
import json
from openai import OpenAI

client = OpenAI()  # 需要 OPENAI_API_KEY；也可以传 base_url 指向本地兼容服务

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_course",
            "description": "按模块编号检索课程目录，返回模块主题与章节清单",
            "parameters": {
                "type": "object",
                "properties": {
                    "module_id": {
                        "type": "string",
                        "description": "课程模块编号，例如 3.10.2.4"
                    }
                },
                "required": ["module_id"],
            },
        },
    }
]

COURSE_INDEX = {"3.10.2.4": "Tool Use and Protocols：Agent 的手；6 章。"}


def search_course(module_id: str) -> str:  # 应用侧真实执行
    return COURSE_INDEX.get(module_id, "未收录该模块")


def run_once(user_text: str, max_steps: int = 3) -> str:
    messages = [{"role": "user", "content": user_text}]
    for _ in range(max_steps):
        msg = client.chat.completions.create(
            model="gpt-4o-mini", messages=messages, tools=TOOLS
        ).choices[0].message
        messages.append(msg)                # 保留助手消息（含 tool_calls）
        if not msg.tool_calls:              # 没有调用声明 → 这就是最终回答
            return msg.content
        for call in msg.tool_calls:         # 模型只声明，应用此刻才真正执行
            module_id = json.loads(call.function.arguments)["module_id"]
            messages.append({"role": "tool", "tool_call_id": call.id,
                             "content": search_course(module_id)})
    return "已达最大轮次，停止"
\`\`\`

代码中最容易遗漏的是第四步。若执行结果未以 \`tool\` 消息追加，模型看不到观察值，只能重复声明调用或基于参数化知识作答。回填之后，模型才具备依据执行结果组织回答的条件。循环还需设置最大步数，避免模型持续发起调用。

## 与 ReAct 文本协议的对照

ReAct 的循环可写作 Thought、Action、Observation 的重复序列。函数调用不改变这一循环骨架，只把 Action 槽从自由文本替换为受 schema 约束的 JSON，并把 Observation 槽交给应用写入的 \`tool\` 消息。按此定义，函数调用是结构化约束下的 ReAct 动作槽。

| 维度 | ReAct 文本协议 | Function Calling |
|---|---|---|
| Action 格式 | 自由文本，如 \`Action: Search[3.10.2.4]\` | JSON：\`{"name": ..., "arguments": {...}}\` |
| 解析方式 | 正则或关键字匹配，易失效 | 应用按 schema 解析 |
| 参数约束 | 无，依赖模型自行遵循 | 生成时受 schema 引导，可选 strict 强约束 |
| 依赖条件 | 任意文本模型可用 | 模型需支持 tools |

文本协议的优势在于适用范围：不具备工具调用能力的本地模型或旧模型仍可通过文本动作构建智能体。两种方式面向不同模型能力，可以共存于同一系统，主链路使用函数调用，模型不支持 \`tools\` 时降级到文本动作；代价是两套解析逻辑需要分别维护。

文本协议的脆弱性集中在解析环节。Action 内容为自由文本，应用只能依靠正则或关键字抽取；措辞变化或多余空白均可能导致匹配失败，而匹配失败发生在动作槽上，会直接浪费整轮推理。JSON 把这一约定固化在格式中，应用无需推断边界。

## 机制的保证范围

该机制保证调用声明是合法 JSON 并符合给定 schema，但不保证工具选择正确或参数语义合理。工具选择依赖描述质量，参数越界依赖应用侧校验，权限控制与注入防护均不在其职责内。模型可能被诱导调用危险工具或伪造参数，工具返回的内容同样应按不可信输入处理。

常见故障有三类：未对 \`arguments\` 执行 \`json.loads\`，导致得到字符串而非字典；未回填 \`tool\` 消息，导致模型反复请求调用或凭空作答；未设置最大步数，导致循环持续进行。

因此，函数调用提供的是格式层面的可靠性，而非事实层面的可靠性。执行权留在应用侧的意义正在于此：一段能够拒绝调用的代码，比模型在文本中作出的承诺更可依赖。

## 要点

- 函数调用中，模型只输出调用声明，执行、校验与日志由应用承担。
- \`arguments\` 为 JSON 字符串，\`id\` 用于结果与调用的关联。
- \`tool\` 消息回填是闭环成立的必要条件，与最大步数共同构成基本保护。
- 相对 ReAct 文本协议，函数调用将 Action 与 Observation 槽结构化。
- schema 保证形状，不保证选型、语义、权限或输入可信。
`;export{e as default};
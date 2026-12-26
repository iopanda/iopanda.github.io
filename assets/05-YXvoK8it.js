var e=`---
title: 最小 ReAct Agent 的纯 Python 实现
date: 2026-09-03
category: ai-basics
summary: 以纯 Python 实现不依赖框架的最小 ReAct Agent，说明系统提示、工具表与循环的职责，并分析终止条件、扩展方式与常见故障。
tags: [ai-agent, react]
keywords: [ReAct, 最小实现, 工具调用, 观察注入, 终止条件, 上下文管理]
draft: false
---

最小 ReAct Agent 是能够跑通 ReAct 循环的最短可运行程序。它不依赖编排框架，也不依赖原生 function calling 的结构化协议：模型在文本中输出 Thought 与 Action，代码解析动作、执行工具并把 Observation 写回上下文。本节以读取成绩文件、计算平均分、指出最高分这一任务为例，给出约六十行 Python 的实现，并分析其协议、终止条件与故障模式。

## 三件套与设计取舍

最小实现由三个部分组成：系统提示（system prompt）、工具表（tool table）与循环（loop）。系统提示规定输出协议，每轮输出 Thought 与 Action，任务完成时输出 Final Answer；工具表把工具名映射到 Python 函数；循环负责调用模型、解析动作、执行工具与回填观察。三者缺一，循环便无法可靠运行。

| 要素 | 在实现中的位置 |
|---|---|
| 模型 | \`client.chat.completions.create(...)\` |
| 上下文 | \`messages\` 列表：系统指令、任务、每轮轨迹与 Observation |
| 规划 | 模型每轮输出的 Thought |
| 工具 | \`read_file\`、\`calc\` 与 \`TOOLS\` 字典 |
| 记忆 | \`messages\` 中的历史消息 |
| 循环 | \`run()\` 中的 for 循环 |
| 观察注入 | 代码追加 Observation，不经过模型转述 |

不依赖框架的含义包括两项：不使用 LangGraph、AutoGen 等编排框架，也不使用原生 function calling。模型输出的文本本身就是动作指令，只要端点支持 OpenAI 兼容的 Chat Completions API 即可运行。代价是解析依赖正则表达式，鲁棒性弱于结构化协议；收益是循环的每一步都可见，便于调试与教学。

先手写一遍的价值在于把名词映射到代码：模型对应客户端调用，上下文对应 \`messages\` 列表，规划对应每轮生成的 Thought，工具对应 \`TOOLS\` 字典，记忆对应历史消息。上一节所述“工具结果由执行环境注入”的原则也在这一实现中落地。框架额外提供的状态持久化、重试、断点与人工确认，只有在理解这一骨架之后才能被正确评价。

## 实现：协议、工具与循环

运行前需安装 \`openai\` 包并设置 \`OPENAI_API_KEY\`。使用自建端点时，应把 \`MODEL\` 替换为实际可用的模型名，并向 \`OpenAI()\` 传入 \`base_url\`。

\`\`\`python
"""react_min.py —— 最小 ReAct Agent:零框架,LLM API + 约 60 行 Python。"""
import re
from openai import OpenAI

client = OpenAI()            # 默认读 OPENAI_API_KEY;自建端点加 base_url=...
MODEL = "gpt-4o-mini"        # 换成你部署 / 可用的模型名

SYSTEM = """你是课程助教 Agent,按 ReAct 格式工作,每轮只输出:
Thought: 你的思考
Action: 工具名["参数"]
若任务已完成则输出:Final Answer: 最终回答
可用工具:read_file["路径"]、calc["算式"];Observation 由系统注入,不得编造。"""

def read_file(path: str) -> str:
    """工具 1:读文本文件,返回限长 1500 字符,防止撑爆上下文。"""
    with open(path, encoding="utf-8") as f:
        text = f.read()
    return text[:1500] + ("\\n...(过长已截断)" if len(text) > 1500 else "")

def calc(expr: str) -> str:
    """工具 2:计算器,白名单之外的字符一律拒绝。"""
    if not re.fullmatch(r"[\\d+\\-*/().\\s]+", expr):
        return "错误:算式含非法字符"
    try:
        return str(eval(expr, {"__builtins__": {}}, {}))
    except Exception as e:
        return f"错误:{e}"

TOOLS = {"read_file": read_file, "calc": calc}   # 工具表:注册即上岗

def run(task: str, max_steps: int = 8) -> str:
    """ReAct 循环:Thought → Action → Observation,直到 Final Answer。"""
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": task}]
    for step in range(1, max_steps + 1):      # 终止条件 ②:步数硬上限
        reply = client.chat.completions.create(
            model=MODEL, messages=messages, temperature=0)
        text = reply.choices[0].message.content or ""
        print(f"\\n===== 第 {step} 步 =====")   # 轨迹打印:每步决策可见
        print(text)
        if "Final Answer:" in text:           # 终止条件 ①:任务完成
            return text.split("Final Answer:", 1)[1].strip()
        m = re.search(r'Action:\\s*(\\w+)\\[["\\']([^"\\']+)["\\']\\]', text)
        if not m:                             # 终止条件 ③:协议崩坏,停!
            return "失败:无法解析 Action,轨迹见上方打印"
        name, arg = m.group(1), m.group(2)
        try:                                  # Observation 由代码注入,
            obs = TOOLS[name](arg)            # 不经过模型的嘴
        except Exception as e:
            obs = f"工具执行失败:{e}"
        print(f"---- Observation: {obs[:200]}")
        messages += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"Observation: {obs}"}]
    return "达到最大步数仍未完成,已终止。"

if __name__ == "__main__":
    task = "读取 homework/grades.txt,计算全班平均分,并指出最高分是谁。"
    print(run(task))
\`\`\`

两个工具都带有明确取舍。\`read_file\` 把返回值限制在 1500 字符，Observation 用于让模型查看当前信息，无需保存完整文档，这是上下文窗口意识在代码中的首次落地。\`calc\` 先以正则白名单放行数字、运算符、括号与空白，再在禁用内置函数的条件下调用 \`eval\`；白名单只降低注入风险，生产实现应改用抽象语法树（AST）解析或独立沙箱。模型的工具动作是一行 \`Action: 工具名["参数"]\`，由正则表达式解析。该协议对模型要求低，不支持 function calling 的端点也能运行，但解析容易失败。升级到原生 function calling 后，工具结果会以独立的 tool 消息返回。

## 运行轨迹与终止条件

\`\`\`
===== 第 1 步 =====
Thought: 需要先读取成绩文件,才能计算平均分。
Action: read_file["homework/grades.txt"]
---- Observation: 张三 85 分,李四 90 分,王五 92 分(共 3 人)。
===== 第 2 步 =====
Thought: 已拿到成绩。先算平均分,再比较出最高分。
Action: calc["(85+90+92)/3"]
---- Observation: 89.0
===== 第 3 步 =====
Thought: 平均分 89.0;三名学员中 92 分最高,是王五。
Final Answer: 全班平均分 89.0 分,最高分是王五(92 分)。
\`\`\`

轨迹中有两处值得关注。第一步中模型先读取文件再计算，没有依据参数记忆直接报告成绩，对应 ReAct 用推理驱动行动、用行动为推理提供外部信息的设计。第三步由模型选择 Final Answer 收尾；在系统提示的约束下，模型决定何时结束，代码只负责识别该标记并返回答案。

| 终止条件 | 触发情形 | 作用 |
|---|---|---|
| 模型输出 \`Final Answer:\` | 模型判定任务完成 | 正常出口，返回最终回答 |
| 步数达到 \`max_steps\` | 任务过于困难，或模型反复切换步骤 | 防止无限循环与 token 消耗失控 |
| Action 解析失败 | 输出偏离约定协议 | 防止把错误文本当作动作执行 |

三个出口的共同点是，循环不会自行停止，停止条件必须由代码规定。模型可以判断任务是否完成，但不具备可靠的停止责任，这与上一节关于模型缺少“我做不到”开关的讨论一致。把 \`max_steps\` 设为 2 后，程序在第二步完成平均分计算后结束循环，返回达到最大步数而未完成的提示，说明硬上限会在任务中途截断执行。

## 扩展与故障模式

添加工具只需在 \`TOOLS\` 中注册，循环代码无需修改。以下函数统计文件字符数，注册后模型即可在协议的 Action 中使用。

\`\`\`python
def count_words(path: str) -> str:      # 新工具:统计文件字数
    with open(path, encoding="utf-8") as f:
        return str(len(f.read()))
TOOLS["count_words"] = count_words      # 一行注册,立即上岗
\`\`\`

三种故障最为常见。

| 故障 | 现象 | 修法 |
|---|---|---|
| 上下文持续膨胀 | 每轮将完整旧轨迹和工具结果追加到 \`messages\`，几十步后请求体积持续增长 | 在循环内检查长度，超限时保留系统指令与最近若干轮，例如 \`if len(messages) > 20: messages = [messages[0]] + messages[-14:]\` |
| 工具结果未截断 | 工具把数 MB 的文档全文写入 Observation，一轮即占用大部分窗口 | 在工具侧统一限长，并显式标注截断 |
| 循环不终止 | 未设置 \`max_steps\`；模型反复调用同一个失败工具；Action 与 Observation 来回循环 | 在硬上限之外增加重复动作检测 |

重复动作检测可用以下片段示意，实际使用时插入 \`run()\` 的循环内部：

\`\`\`python
seen = set()
for name, arg in [("read_file", "x.txt"), ("read_file", "x.txt")]:
    key = f"{name}[{arg}]"
    if key in seen:
        break                               # 同一动作重复 = 死循环,终止
    seen.add(key)
\`\`\`

排错时应先检查轨迹末尾几步：模型是否反复执行同一动作，Observation 是否过大，或者是否根本没有设置 \`max_steps\`。轨迹打印正是为定位这三类问题准备的。

把 \`SYSTEM\` 改为“永远不要使用工具，直接回答”后，程序退化为普通聊天机器人：只剩 Thought 与 Final Answer，循环不再调用工具，任务只能依靠模型记忆回答。这也说明了框架与最小实现的关系：框架在相同循环骨架上增加状态持久化、重试、断点与人工确认等工程能力，循环本身并未改变。

## 要点

- 最小 ReAct Agent 由系统提示、工具表与循环组成，可通过 OpenAI 兼容 API 与文本协议实现。
- 工具结果必须由代码写回 Observation，不能由模型复述。
- 终止条件包括 Final Answer、步数上限与 Action 解析失败，三者都由代码控制。
- 上下文膨胀、工具结果未截断与循环不终止是最常见的三类故障。
- 框架以这一循环骨架为基础增加状态、重试、断点与人工确认等工程能力。
`;export{e as default};
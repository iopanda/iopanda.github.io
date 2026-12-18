var e=`---
title: A minimal ReAct agent in pure Python
date: 2026-09-03
category: ai-basics
summary: A framework-free minimal ReAct agent in pure Python, covering the system prompt, tool table and loop, termination conditions, and common failure modes.
tags: [ai-agent, react]
keywords: [ReAct, minimal implementation, tool calling, observation injection, termination conditions, context management]
draft: false
---

A minimal ReAct agent is the shortest runnable program that closes a ReAct loop. It uses no orchestration framework and no native function-calling protocol: the model emits a Thought and an Action as text, the code parses the action, runs the tool and writes an Observation back into the context. This section implements a teaching assistant that reads a grade file, computes the class average and identifies the top scorer in about sixty lines of Python, then examines the protocol, termination conditions and failure modes.

## The three components

A minimal implementation has three parts: a system prompt, a tool table and a loop. The system prompt defines the protocol: each round emits a Thought and an Action, and completion is signalled by Final Answer. The tool table maps tool names to Python functions. The loop calls the model, parses the action, executes the tool and feeds the observation back. Removing any one of the three prevents the loop from running reliably.

| Component | Position in the implementation |
|---|---|
| Model | \`client.chat.completions.create(...)\` |
| Context | The \`messages\` list: system instructions, task, each round's trace and Observation |
| Planning | The Thought generated each round |
| Tools | \`read_file\`, \`calc\` and the \`TOOLS\` dictionary |
| Memory | The message history inside \`messages\` |
| Loop | The \`for\` loop in \`run()\` |
| Observation injection | Code appends the Observation without model retelling |

Using no framework has two precise meanings: no LangGraph or AutoGen, and no native function calling. The text emitted by the model is itself the action instruction, so any endpoint that supports the OpenAI-compatible Chat Completions API can run it. The cost is regular-expression parsing, which is less robust than a structured protocol; the benefit is that every step of the loop is visible for debugging and instruction.

Writing the program once maps the vocabulary onto code: the model is a client call, the context is the \`messages\` list, planning is the Thought generated each round, tools are the \`TOOLS\` dictionary, and memory is the message history. The principle from the previous section that tool results are injected by the execution environment becomes concrete here. The state persistence, retry, checkpoint and human approval that a framework adds can be evaluated correctly only after this skeleton is understood.

## Implementation: protocol, tools and loop

Before running, install the \`openai\` package and set \`OPENAI_API_KEY\`. With a self-hosted endpoint, replace \`MODEL\` with a usable model name and pass \`base_url\` to \`OpenAI()\`.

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

Both tools involve explicit trade-offs. \`read_file\` caps the return value at 1500 characters: an Observation is information for the model to inspect in the current round, not a store for a full document, which is the first place where the context-window constraint shapes the code. \`calc\` first applies a regular-expression whitelist for digits, operators, parentheses and whitespace, then calls \`eval\` with builtins disabled; the whitelist only lowers injection risk, and production code should use an abstract syntax tree (AST) parser or an isolated sandbox. A tool action is a single \`Action: tool["argument"]\` line parsed by a regular expression. The protocol demands little of the model and works with endpoints that do not support function calling, but parsing is fragile. After upgrading to native function calling, tool results arrive as separate tool messages.

## Run trace and termination conditions

The system prompt and grade file are in Chinese, so the program's output is in Chinese as well; the structure is the same.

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

Two points in the trace stand out. In step one the model reads the file before calculating and does not report scores from parameter memory, which corresponds to ReAct using reasoning to drive action and action to supply reasoning with external information. In step three the model chooses to finish with Final Answer. Within the constraints of the system prompt, the model decides when to stop, and the code only recognises the marker and returns the answer.

| Termination condition | Trigger | Effect |
|---|---|---|
| The model emits \`Final Answer:\` | The model judges the task complete | Normal exit that returns the final answer |
| Steps reach \`max_steps\` | The task is too hard, or the model keeps switching steps | Prevents endless looping and runaway token consumption |
| Action parsing fails | The output departs from the agreed protocol | Prevents malformed text from being executed as an action |

All three exits share one property: the loop does not stop by itself, so the stopping conditions must be specified in code. The model can judge whether the task is complete, but it does not carry reliable responsibility for stopping, consistent with the previous section's discussion of a missing "I can't" switch. With \`max_steps\` set to 2, the program computes the average in step two, exits the loop and returns the message that the maximum number of steps was reached, showing that a hard cap can cut a task off mid-way.

## Extensions and failure modes

Adding a tool requires only registration in \`TOOLS\`; the loop code does not change. The function below counts the characters in a file, and once registered the model can call it through the Action protocol.

\`\`\`python
def count_words(path: str) -> str:      # 新工具:统计文件字数
    with open(path, encoding="utf-8") as f:
        return str(len(f.read()))
TOOLS["count_words"] = count_words      # 一行注册,立即上岗
\`\`\`

Three failures are common.

| Failure | Symptom | Fix |
|---|---|---|
| Context keeps growing | Every round appends the full trace and tool results to \`messages\`, and the request size grows across dozens of steps | Check length inside the loop and, above a threshold, keep the system instructions plus recent rounds, for example \`if len(messages) > 20: messages = [messages[0]] + messages[-14:]\` |
| Tool results are not truncated | A tool writes a multi-megabyte document into an Observation, consuming most of the window in one round | Cap output on the tool side and mark truncation explicitly |
| The loop does not terminate | \`max_steps\` is not set; the model calls the same failing tool repeatedly; Action and Observation chase each other | Add repeated-action detection in addition to the hard cap |

Repeated-action detection can be illustrated by the fragment below, inserted inside \`run()\`'s loop in an actual implementation:

\`\`\`python
seen = set()
for name, arg in [("read_file", "x.txt"), ("read_file", "x.txt")]:
    key = f"{name}[{arg}]"
    if key in seen:
        break                               # 同一动作重复 = 死循环,终止
    seen.add(key)
\`\`\`

When debugging, inspect the last few steps of the trace: is the model repeating the same action, is the Observation too large, or was \`max_steps\` never set? The trace printing exists for exactly these cases.

Changing \`SYSTEM\` to "never use tools; answer directly" reduces the program to an ordinary chatbot: only Thought and Final Answer remain, the loop no longer calls tools, and the task has to be answered from model memory. This also clarifies the relation between frameworks and the minimal implementation: a framework adds state persistence, retries, checkpoints and human approval on the same loop skeleton; the loop itself does not change.

## Key points

- A minimal ReAct agent consists of a system prompt, a tool table and a loop, and can be implemented with an OpenAI-compatible API and a text protocol.
- Tool results must be written back as Observations by code rather than retold by the model.
- Termination conditions include Final Answer, a step limit and Action parsing failure, all controlled by code.
- Context growth, untruncated tool results and non-terminating loops are the three most common failure modes.
- A framework extends this loop skeleton with state, retries, checkpoints and human approval.
`;export{e as default};
var e=`---
title: ReAct：推理与行动交错的工具调用循环
date: 2026-09-03
category: ai-basics
summary: 解释 ReAct 如何以推理、行动与观察的交错循环利用工具返回的信息，并分析其幻觉抑制效果与串行成本。
tags: [ai-agent, planning-reasoning, react]
keywords: [ReAct, 工具调用, 观察注入, 函数调用, 接地]
draft: false
---

课程助教需要回答：「张三两次小测分别为 86 分与 92 分，平均分是否达到 85 分的优秀线？」若使用思维链，模型可以给出完整推导：假设两次成绩为 86 与 92，求和 178，除以 2 得 89，89 大于 85，因此达到优秀线。推导的每一步都没有错误，但它依赖一个未被验证的前提：86 与 92 来自何处。若模型记错学员，或把李四的分数归到张三名下，整条推理链会在形式上自洽，结论却完全错误。

ReAct 处理这一问题的方式是先读取成绩文件，再基于真实观察继续推理。它把推理（Reason）与行动（Act）交错：推理进行到需要外部信息的步骤时，调用工具取得观察（Observation），再把观察送回下一步推理。Yao 等人（2022）提出这一结构，并在问答、事实核查与交互决策任务上验证了其效果。本节讨论 ReAct 的循环结构、观察注入约束、两种动作编码，以及串行执行带来的成本与工程对策。

## ReAct 的定义与循环结构

ReAct 是 Reason + Act 的缩写。模型每轮交替输出推理轨迹（Thought，包含子目标、行动理由与对观察的分析）和行动指令（Action，指定工具名与参数）；工具执行的结果作为 Observation 由执行层写回上下文，驱动下一轮 Thought。这一循环对应「感知—规划—行动—观察」架构，也是 Agent 运行循环的具体实现。

一条完整的轨迹如下：

\`\`\`text
Thought 1: 我需要先拿到成绩数据，才能核对张三的两次小测分数。
Action 1:  read_scores["data/scores.json"]
Observation 1: 张三：小测一 86 分，小测二 92 分；李四：小测一 74 分……
Thought 2: 已确认张三两次为 86 与 92。下一步算平均，再与 85 比较。
Action 2:  calc["(86 + 92) / 2"]
Observation 2: 89.0
Thought 3: 89.0 大于 85，达到优秀线。任务完成。
Final Answer: 张三平均分 89 分，超过 85 分的优秀线。
\`\`\`

与 CoT 相比，CoT 将全部推理压缩在一次生成中，属于完全在模型内部进行的推演；ReAct 将推理分解为多轮，每轮推理之后可以调用工具验证，再依据新证据继续推理。因此，ReAct 适用于需要外部数据或需要执行动作的任务，而 CoT 适用于单步内部、所需信息已在上下文中的推理。

## 观察注入与接地机制

CoT 在依赖外部数据的任务上有两类失效方式。其一是缺少外部观察：对于「查询本学期缺勤次数最多的学员」这类任务，无论推理链多完整，都缺少数据来源。其二是链上幻觉与错误传播：中间步骤可能编造一个看似显然的事实，后续步骤整齐地建立在错误之上，且因整体自洽而难以发现。

ReAct 的应对方式是把推理接地（grounding）到真实环境。Thought 决定需要查询或验证什么，Action 把推理转换为对工具的调用，Observation 返回外部结果并校正后续 Thought；若中间推理编造了数值，下一次观察会将其暴露。论文将机制概括为：推理轨迹帮助模型诱导、跟踪与更新行动计划，并处理异常；行动则让模型接入知识库、环境等外部信息源。

实证方面，Yao 等人（2022）在 HotpotQA 与 FEVER 上通过调用一个简单的 Wikipedia API，克服了 CoT 的幻觉与错误传播；在两个交互决策基准 ALFWorld 与 WebShop 上，ReAct 仅使用一两条上下文示例，在绝对成功率上分别比模仿学习和强化学习方法高出 34% 与 10%。这些结果没有更换模型，也没有进行微调，改变的只是模型的使用方式。

循环中有一条容易放松的约束：Observation 必须是执行层写回上下文的真实结果，不能由模型自行转述。如果允许模型叙述工具返回了什么，它会在转述阶段补全、润色或猜测，而这一位置正是最需要真实数据的地方。执行层在代码中调用工具，把返回值直接拼入下一轮消息，模型只负责读取；系统提示同时明确禁止编造观察。这一约束与输入护栏的原则一致：外部状态由代码传递，不经过模型的自述。

## 动作的两种编码

同一套循环可以用两种方式把 Action 交给执行层：

| 编码方式 | 动作形式 | 解析与校验 | 兼容性与约束 |
|---|---|---|---|
| 文本协议 | 模型输出 \`Action: 工具名["参数"]\` | 代码使用正则解析，格式脆弱 | 任意 OpenAI 兼容端点均可运行 |
| function calling | 模型返回结构化的 \`tool_calls\`，包含工具名与 JSON 参数 | 执行层解析并校验参数，调用工具后以 \`tool\` 消息回填结果 | 依赖服务端支持结构化工具调用 |

两种编码在循环中的作用相同，差别只在动作的声明格式。文本协议把工具名和参数编码为自由文本，任何对话补全接口都能承载，但模型多写一个引号或改变括号形式就会导致解析失败；function calling 把动作声明为结构化字段，工具名与参数分开传递，解析稳定性更高。Yao 等人的原始实现使用文本协议，当前多数产品使用 function calling。两种方式并不改变 Thought—Action—Observation 的语义，只改变动作在消息中的表示。

## 多步任务的实现

在最小 ReAct 实现的基础上，多步循环包含三部分：系统提示（协议与工具表）、工具表（工具名到函数的映射）、循环（调用模型、解析动作、执行工具、注入 Observation）。终止条件有三类：输出 \`Final Answer\`、达到步数上限、Action 解析失败。与最小版本相比，本节在系统提示中要求 Thought 写清「已完成什么、这一步为什么、接下来做什么」，使每一步的意图可以被检查，这也是后续无效步骤统计的基础。

\`\`\`python
"""react_multi.py —— 课程助教多步 ReAct：查成绩文件 → 计算 → 判定，5 步内完成。"""
import json
import re
from openai import OpenAI

client = OpenAI()            # 默认读 OPENAI_API_KEY；自建端点加 base_url=...
MODEL = "gpt-4o-mini"        # 替换为实际部署的模型名

SYSTEM = """作为课程助教 Agent，按 ReAct 格式工作，每轮只输出：
Thought: 模型思考（说明：已完成什么 / 这一步为什么 / 接下来做什么）
Action: 工具名["参数"]
任务完成时输出：Final Answer: 最终回答
可用工具：read_scores["路径"]、calc["算式"]。Observation 由系统注入，不得编造。"""

def read_scores(path: str) -> str:
    """工具 1：读成绩 JSON，返回限长 1200 字符的文本。"""
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    lines = [f"{name}:小测一 {v['quiz1']} 分，小测二 {v['quiz2']} 分"
             for name, v in data.items()]
    text = "\\n".join(lines)
    return text[:1200] + ("\\n...(过长已截断)" if len(text) > 1200 else "")

def calc(expr: str) -> str:
    """工具 2：受限计算器，白名单之外字符一律拒绝。"""
    if not re.fullmatch(r"[\\d+\\-*/().\\s]+", expr):
        return "错误：算式含非法字符"
    try:
        return str(eval(expr, {"__builtins__": {}}, {}))
    except Exception as exc:
        return f"错误：{exc}"

TOOLS = {"read_scores": read_scores, "calc": calc}

def run(task: str, max_steps: int = 5) -> str:
    """ReAct 循环：每步 Thought 带计划感，Observation 由代码注入。"""
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": task}]
    for step in range(1, max_steps + 1):
        reply = client.chat.completions.create(
            model=MODEL, messages=messages, temperature=0)
        text = reply.choices[0].message.content or ""
        print(f"\\n===== 第 {step} 步 =====\\n{text}")
        if "Final Answer:" in text:
            return text.split("Final Answer:", 1)[1].strip()
        m = re.search(r'Action:\\s*(\\w+)\\[["\\']([^"\\']+)["\\']\\]', text)
        if not m:
            return "失败：无法解析 Action，已按协议终止"
        name, arg = m.group(1), m.group(2)
        try:
            obs = TOOLS[name](arg)          # Observation 由代码注入，
        except Exception as exc:            # 不经过模型转述（护栏）
            obs = f"工具执行失败：{exc}"
        print(f"---- Observation: {obs[:200]}")
        messages += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"Observation: {obs}"}]
    return "达到最大步数仍未完成，已终止。"

if __name__ == "__main__":
    task = ("读取 data/scores.json，计算张三两次小测的平均分，"
            "再判断是否达到 85 分的优秀线，并说明依据。")
    print(run(task))
\`\`\`

运行后，第 1 步的 Thought 只决定读取文件；Observation 1 返回全班成绩，模型必须从中选出张三。若模型凭印象作答，可能拿李四的分数参与计算。第 2 步引用观察中的 86 与 92 调用计算工具，第 3 步比较 89.0 与 85 后结束。三步各做一件事，任何一步出错都能从日志定位为取数错误、计算错误或比较错误。每步的 Thought 同时构成下一轮 Action 的理由说明，推理的可见性在跨轮场景中依然成立。

## 成本与适用边界

ReAct 的成本结构清晰：每个动作需要一轮完整推理，动作越多，调用次数与 token 消耗越高；循环天然串行，推理与行动交替，无法跳过。查询 40 名学员的成绩需要 40 次工具调用与 40 轮推理，即使这些查询彼此独立。

轨迹会持续增长。每轮完整文本都进入上下文，中后期模型可能遗忘原始任务，或反复调用同一工具而停滞。工程上通常配置三项措施：Observation 截断、步数硬上限、重复动作检测。对于彼此独立的子任务，可先形成整体计划再并行执行，这一方向由 Plan-and-Execute 与 LLMCompiler 展开；04 章将讨论计划与执行的分离。

| 症状 | 原因 | 处理 |
|---|---|---|
| 长任务逐轮调用，延迟与费用高 | ReAct 串行，推理与行动交替 | 改用 Plan-and-Execute；独立查询并行调度 |
| 轨迹增长后忘记任务 | 每轮全文进入上下文 | 截断 Observation；压缩历史 |
| 反复调用同一工具 | 推理没有新信息，陷入循环 | 步数上限、重复动作检测 |
| Thought 完整但 Action 不匹配 | Thought 是文本，不保证行动质量 | 检查工具描述与参数示例，补充 few-shot 轨迹 |
| Observation 被模型补全 | 模型自行叙述观察 | 观察一律由代码注入 |
| 格式漂移导致解析失败 | 长对话稀释协议 | 解析失败即终止，或改用 function calling |

## 要点

- ReAct 以 Thought → Action → Observation 循环交错推理与行动，每轮推理都能得到外部观察的校正。
- 观察必须由执行层注入；模型自行转述会破坏接地并引入编造。
- Yao 等人（2022）报告，ReAct 借助简单的 Wikipedia API，在 HotpotQA 与 FEVER 上降低了 CoT 的幻觉与错误传播；在 ALFWorld 与 WebShop 上，以绝对成功率 34% 与 10% 的幅度超过模仿学习和强化学习方法。
- 动作编码有文本协议与 function calling 两种，循环逻辑相同，差异在声明格式与解析稳定性。
- 主要成本是每步一次推理与串行执行；步数上限、观察截断与重复动作检测是必要防护。
`;export{e as default};
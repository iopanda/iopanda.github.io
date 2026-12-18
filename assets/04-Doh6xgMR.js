var e=`---
title: Plan-and-Execute：显式规划与任务分解
date: 2026-09-03
category: ai-basics
summary: 分析 Plan-and-Execute 的规划与执行分工、适用任务条件、实现变体，以及它与 ReAct 在成本和灵活性上的权衡。
tags: [ai-agent, planning-reasoning, plan-execute]
keywords: [Plan-and-Execute, 任务分解, 计划修订, 并行子任务, LLMCompiler]
draft: false
---

期末复习计划、课程调研报告和学期总结具有相似的任务结构：步骤可以在开始前枚举，通常依次经历材料搜集、大纲拟定、内容撰写与结果校对，顺序相对稳定。ReAct 在这类任务上按步决策，每个工具动作都伴随一次完整推理，查询四十名学员的成绩需要支付四十次全量推理；同时，每一步只关注当前子问题，缺少全局视角，轨迹容易绕行。

Plan-and-Execute（P&E）把规划从执行中分离出来：规划器（planner）先产出完整步骤清单，执行器（executor）逐项完成，执行结果可以回传规划器以决定继续、修订或收尾。这一分工改变了决策时机，也改变了成本结构、审计方式和失败处理方式。

## 规划与执行的职责分离

在 P&E 中，规划器负责把目标分解为显式、有序的步骤清单（plan），执行器负责完成清单中的每一项。LangChain 在 2023 年的技术文章中将这一模式整理为工程范式。与 ReAct 的关键区别在决策时机：ReAct 在每一步临时决定下一个动作，计划分散在各轮 Thought 中；P&E 将思考集中在一次可检查的计划里，执行阶段只认领其中一个步骤。

任务分解是该模式的核心操作，它把目标转换为有序步骤，并暴露步骤之间的依赖。以「生成一份期末 SQL 复习计划」为例，规划器可能输出：读取章节地图、统计薄弱知识点、生成复习卡、汇总为文档并给出时间建议。前一步的输出构成后一步的输入；依赖关系被显式记录之后，执行阶段才可能并行调度或局部重跑。

## 计划先行的收益与条件

P&E 的收益集中在三个方面。规划器一次生成全局计划，能够减少遗漏，其思路与思维链中的整体推理接近。执行器承担范围明确的步骤，职责单一，可以换用更小、更便宜的模型，大模型只在规划和最终汇总阶段出现。计划本身可展示、可修订，失败能够定位到具体步骤，从而区分计划错误与执行错误。

这些收益有前提。任务能否预分解、步骤依赖是否事前可知、中途转向的频率以及步骤数量，共同决定计划先行的合理性：

| 判据 | 倾向 ReAct | 倾向 P&E |
|---|---|---|
| 任务能否预分解 | 不能：结果未知、边探边定（修复未复现的缺陷） | 能：步骤可事前枚举（报告 = 搜集 + 大纲 + 撰写 + 校对） |
| 步骤依赖事前是否可知 | 依赖在执行中才暴露 | 依赖基本固定，只有局部不确定 |
| 中途转向频率 | 高：环境变化快（实时行情、开放问答） | 低：信息源稳定（课程资料、本地文件） |
| 步骤数量与单价 | 少（1~3 步）：计划本身是浪费 | 多（≥5 步）：计划成本被摊薄 |

当结果未知、依赖在执行中暴露、方向变化频繁，或步骤数量仅为一到三步时，计划开销难以摊薄，直接执行更合适。步骤达到五步以上、信息源稳定且依赖大致固定时，一次性计划的成本更容易被后续执行覆盖。

## 与 ReAct 的对照

| 维度 | ReAct | Plan-and-Execute |
|---|---|---|
| 决策时机 | 边想边做，每步临时决定 | 先整体计划，再逐项执行 |
| 全局视野 | 弱：只计划眼前一步，易绕行 | 强：计划覆盖全任务，遗漏更少 |
| 单步成本 | 每动作一次全量推理，成本高 | 执行可复用上下文、可换轻量模型，成本较低 |
| 灵活性 | 高：观察随时改变下一步 | 低：中途新信息可能被计划忽略 |
| 计划过期风险 | 低：计划从未固化 | 高：环境变化而计划不变，需要修订 |
| 可审计性 | 轨迹可见，但意图分散 | 计划即蓝图，错误定位到步骤 |

两种模式并不互斥，常见组合是在 P&E 的执行器内部运行 ReAct：计划提供整体结构，执行保留局部自主决策，计划外情况由内层循环处理；长程 ReAct 也可以周期性地生成阶段计划。组合的代价是控制流更复杂，计划提供的审计边界会被内层轨迹部分模糊。因此，模式选择需要同时考虑任务结构和团队对可控性的要求。

## 最小实现与执行流程

最小实现包含四个环节：规划器通过一次模型调用输出编号步骤；循环遍历步骤，将当前步骤与已完成上下文交给执行器；执行器在内嵌的 ReAct 循环中完成该步，最多执行三个动作；任一步失败时，失败原因回传规划器并触发修订，全部完成后由汇总调用生成最终回答。

下面的实现复用第 03 章 react_multi.py 中的工具注册表。

\`\`\`python
"""plan_execute_demo.py —— 最小 Plan-and-Execute：计划 → 逐项执行 → 失败修订。
复用 react_multi.py 的工具表（read_scores / calc），先把该文件放同目录。"""
import re
from openai import OpenAI
from react_multi import TOOLS        # 工具注册表，import 不会触发其 main

client = OpenAI()                    # 默认读 OPENAI_API_KEY；自建端点加 base_url=...
MODEL = "gpt-4o-mini"                # 换成你自己部署的模型名

PLANNER_SYSTEM = "你是规划器。把用户任务分解为 3~5 步，每行一步，只输出编号列表，不要输出其他内容。"
EXEC_SYSTEM = """你是执行器，为完成当前这一步按 ReAct 格式工作：
Thought: 思考
Action: read_scores["路径"] 或 calc["算式"]
步骤完成时输出：Done: 步骤结果
Observation 由系统注入，不得编造。"""

def complete(messages: list) -> str:
    """一次 OpenAI 兼容调用，返回文本。"""
    reply = client.chat.completions.create(
        model=MODEL, temperature=0, messages=messages)
    return reply.choices[0].message.content or ""

def plan(task: str) -> list:
    """规划器：一次调用产出编号计划，正则解析成步骤列表。"""
    text = complete([{"role": "system", "content": PLANNER_SYSTEM},
                     {"role": "user", "content": task}])
    return re.findall(r"^\\d+\\.\\s*(.+)$", text, re.M)

def run_step(step: str, max_actions: int = 3) -> str:
    """执行器：步骤内嵌迷你 ReAct。"""
    messages = [{"role": "system", "content": EXEC_SYSTEM},
                {"role": "user", "content": step}]
    for _ in range(max_actions):
        text = complete(messages)
        if "Done:" in text:
            return text.split("Done:", 1)[1].strip()
        m = re.search(r'Action:\\s*(\\w+)\\[["\\']([^"\\']+)["\\']\\]', text)
        if not m:
            return "失败：无法解析 Action"
        try:
            obs = TOOLS[m.group(1)](m.group(2))
        except Exception as exc:     # 工具报错、文件缺失都算步骤失败
            obs = f"失败：工具执行出错：{exc}"
        messages += [{"role": "assistant", "content": text},
                     {"role": "user", "content": f"Observation: {obs}"}]
    return "失败：该步骤动作数超限"

def main():
    task = ("读取 data/scores.json，找出两次小测都低于 60 分的学员名单，"
            "并计算他们两次的平均分。")
    results, note = [], ""
    for attempt in range(2):         # 至多两轮：任一步失败 → 修订计划再跑
        results = []                 # 修订后的计划从头执行，避免混入上一轮结果
        steps = plan(task + note)
        print("== 计划 ==\\n" + "\\n".join(steps))
        for idx, step in enumerate(steps, 1):
            print(f"== 执行第 {idx} 步： {step}")
            out = run_step(step)
            print(f"结果： {out[:200]}")
            if out.startswith("失败"):
                note = f"\\n提示：第 {idx} 步失败（{out}），请修订计划完成剩余目标。"
                break
            results.append(out)
        else:                        # 本轮全部成功，收尾
            break
    final = complete([{"role": "system", "content": "你是课程助教，汇总分步结果成最终回答。"},
                      {"role": "user", "content": "\\n".join(f"{i}. {r}"
                                                     for i, r in enumerate(results, 1))}])
    print(f"\\n== 最终回答 ==\\n{final}")

if __name__ == "__main__":
    main()
\`\`\`

代码中有两处需要关注。执行器在步骤内部维护独立的 Thought、Action、Observation 循环，并通过 max_actions 限制动作数量，避免单步无限展开。main 在每一轮尝试开始时清空结果列表，使修订后的计划从完整步骤集重新执行，避免最终汇总混入上一轮的重复结果。

## 变体与并行执行

让计划适应执行变化的变体有三类：

| 变体 | 做法 | 解决的问题 | 代表实现 |
|---|---|---|---|
| 计划修订 | 每步或每几步执行后把结果交回规划器，决定继续、修订或收尾 | 计划过期、执行与假设不符 | LangGraph 版 P&E：每步后将状态交回规划器 |
| 子任务嵌套 | 步骤内部再分解或内嵌 ReAct、P&E（分层规划） | 单步仍过粗，需要局部自主决策 | 本节代码：执行器内嵌迷你 ReAct |
| 并行子任务 | 规划器输出带依赖的 DAG，调度器按依赖并行派发 | ReAct 串行执行慢，独立查询被排队 | LLMCompiler（ICML 2024） |

LLMCompiler 是并行路线的代表。规划器一次生成任务图，节点为工具调用，边为依赖；Task Fetching Unit 在依赖满足后派发节点，Executor 并行执行，Joiner 汇总结果或触发再规划。论文报告相对 ReAct 延迟最高加速 3.7 倍、成本最多节省 6.7 倍、准确率提升约 9%，代价是规划阶段无法并行。同族的 ReWOO 在计划中使用 \`#E1\` 一类变量引用前序输出，减少中间观察的全量回填。

这些变体共享同一条规律：计划是一项固定成本，步骤越多、依赖越清晰，收益越高；步骤很少或依赖关系混乱时，ReAct 的直接执行更为稳定。

## 失效模式与限制

| 症状 | 原因 | 处理 |
|---|---|---|
| 计划引用不存在的文件或资源 | 计划幻觉：规划器虚构资源 | 执行器校验工具与参数，失败信息回传规划器触发修订 |
| 执行与计划脱节 | 计划过期或僵化：执行器只遵循步骤文本 | 每步校验关键假设，步骤内嵌入 ReAct，周期性重规划 |
| 分解粒度过细或过粗 | 粒度未对齐可交付结果 | 目标三到八步，每步对应一个可交付结果 |
| 简单任务仍需等待完整计划 | 首次决策延迟 | 步骤不超过三步或不可预分解时使用 ReAct |
| 长计划占用上下文 | 计划与轨迹同时出现在窗口内 | 计划落盘或写入向量库，只将当前步骤带入上下文 |

这些限制说明，P&E 的有效性依赖任务结构的可预测性。修订机制只能修正局部偏离；当执行过程中不断出现推翻后续步骤的新信息时，频繁重规划的成本会超过直接使用 ReAct。计划粒度应以可交付结果为边界，而非以单个工具动作为边界。

## 要点

- Plan-and-Execute 将任务分解为显式计划，由执行器逐项完成，并允许根据执行结果修订。
- 该模式适合步骤可预分解、依赖大致固定且数量较多的任务；探索型任务更适合 ReAct。
- 执行器职责单一，可以降配模型；计划可审计，错误可以定位到步骤。
- 计划修订、子任务嵌套与并行子任务是三种常见变体，其中 LLMCompiler 以 DAG 调度实现并行。
- 计划是一项固定成本；步骤过少或依赖关系混乱时，其收益不足以抵消首次决策延迟和僵化风险。
`;export{e as default};
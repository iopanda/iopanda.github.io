var e=`---
title: 多 Agent 框架实践：LangGraph、AutoGen 与自研编排
date: 2026-09-03
category: ai-basics
summary: 比较状态图、会话式与自研三条编排路线的抽象、执行能力与选型边界。
tags: [ai-agent, multi-agent]
keywords: [LangGraph, AutoGen, 状态图, 检查点, 框架选型, Microsoft Agent Framework]
draft: false
---

当编排者由 \`plan()\`、\`for\` 循环和字典传参组成时，几十行代码足以跑通固定流程。需求一旦涉及中断续跑、人工审批与按数据分流，控制逻辑会膨胀为条件树，随后往往出现自研调度器的尝试。此时框架提供的主要价值集中在执行层：状态、循环、检查点与人工介入。

多 Agent 框架不能替代协作设计。拓扑、角色划分、消息模式（schema）与评测仍由设计者决定。下面的比较覆盖状态图、会话式与自研三条路线，并以 LangGraph 重写一个编排示例，说明框架接管的内容与边界。

## 框架的职责边界

多 Agent 系统可分为三层。设计层确定拓扑与消息 schema；执行层负责状态流转、循环与条件边、检查点（checkpoint）、人工介入；能力层提供模型、工具、记忆与评测。框架主要接管执行层，能力层由模型提供方与外部服务支撑，设计层仍属于应用开发者。

\`\`\`text
┌────────────────────────────────────────────┐
│ 设计层(框架不管,01~04 章自己定)              │
│   协作拓扑(编排者/流水线/辩论)+ 消息 schema   │
├────────────────────────────────────────────┤
│ 执行层(框架接管)                             │
│   状态流转 | 循环与条件边 | 检查点 | 人工介入  │
├────────────────────────────────────────────┤
│ 能力层(3.10.2.1/2/4/5 已备,框架调用不重写)   │
│   模型 | 工具(MCP) | 记忆 | 评测(3.10.2.7)  │
└────────────────────────────────────────────┘
\`\`\`

框架的抽象会遮蔽实际发送给模型的提示词（prompt）与消息，调试时需要查看底层调用。Anthropic 在《Building Effective Agents》中提醒，成功的系统通常采用简单可组合的模式；引入框架前，应确认其抽象带来的便利超过学习与排错成本。这一提醒并不否定框架，重点在于设计复杂度与工具复杂度需要分别评估。

## 三条编排路线

LangGraph 将流程表达为状态图（state graph），节点对应工作者（worker）函数，边表示数据与控制流向，状态集中在一张共享表中。AutoGen 将协作表达为会话，角色轮流发言并按终止条件结束。自研路线以函数调用、循环和字典传递状态。

| 维度 | LangGraph | AutoGen 系 | 自研 |
|---|---|---|---|
| 核心抽象 | 状态图：节点、边与 State | 会话：可对话的 Agent 轮流发言 | 函数调用链与手写循环 |
| 控制流表达 | 条件边回环，编译期可检查 | 发言轮转与终止条件 | 代码中的 if/for |
| 状态管理 | 显式 State，每步快照 | 会话历史与显式记忆 | 自行传递的字典 |
| 循环与重试 | 条件边；失败写入状态 | 对话规则与工具回调 | 手写循环与退避 |
| 断点续跑 | checkpointer 按 thread_id 存取 | 会话持久化 | 需要自行实现 |
| 人工介入 | interrupt() 挂起与恢复 | 人类可作为 Agent 发言 | 需要自行实现输入通道 |
| 适用场景 | 流程复杂、需要审计与恢复 | 开放式多角色讨论 | 学习、原型与小规模流程 |

三条路线可实现同一套编排者—工作者设计。区别在于工程能力与维护成本：状态可见性、条件路由、断点续跑与人工介入的实现方式不同。拓扑与协议属于设计资产，框架属于执行载体。

## LangGraph 的状态图模型

StateGraph 的基本元素有五项：State 是全图共享的状态表；Node 是读取状态并返回增量更新的函数；Edge 表示固定流向；Conditional Edge 根据状态决定下一节点；Checkpointer 在每个节点执行后保存快照。循环由指回上游的边表达，并行由节点扇出表达。

检查点按 \`thread_id\` 存取，为中断续跑、回放与失败恢复提供基础。\`interrupt()\` 在节点内挂起执行，等待外部输入后恢复。错误处理同样通过状态完成：节点将错误写入 State，条件边将流程导向终止节点或修复分支。控制流由此成为可检查、可回放的结构。

## AutoGen 的会话模型与版本演进

AutoGen 以对话组织协作。经典用法定义一组 \`ConversableAgent\`，加入 \`GroupChat\` 管理器并设定终止条件，由管理器决定发言顺序。该模型适合头脑风暴、多角色讨论与探索型任务，发言内容与轮转规则具有较大的适应性。

版本演进需要纳入评估，因为较早的教程仍以 0.2 的会话式 API 为主。AutoGen 0.4 于 2025 年 1 月发布，采用事件驱动架构。2025 年 10 月，微软宣布将 AutoGen 与 Semantic Kernel 合并为 Microsoft Agent Framework，AutoGen 进入维护模式；Microsoft Agent Framework 于 2026 年 4 月发布 1.0 正式版（GA），社区分支 AG2 继续维护经典会话式 API。

会话模型的控制流包含在发言轮转中。为什么轮到某个角色、经过几轮终止，通常不如状态图直观；需要严格步骤与固定格式时，轮转规则与终止条件需要额外配置，调试也更依赖会话记录。

## 自研编排与框架选型

自研路线的价值在于透明。状态合并、重试语义与 schema 校验都由开发者实现，阅读框架文档时能对应到具体机制。教学演示、代码量较小且没有断点续跑需求的流程，使用函数调用与字典即可；当项目开始实现通用调度器、可配置 DAG 或检查点持久化时，自研已经进入重建框架的范围，应评估迁移。

选型需要区分设计问题与执行问题。协作拓扑错误、消息 schema 缺失或工具边界不清，不会因为采用框架而消失。框架提高执行过程的可观察性与可恢复性，设计缺陷仍然需要在应用层修复。

| 项目情况 | 推荐路线 | 依据 |
|---|---|---|
| 流程复杂，需要精确控制步骤、重试、并发与审计 | LangGraph | 状态图显式表达控制流，checkpointer 与 interrupt() 提供恢复和人工介入 |
| 开放式多角色讨论、头脑风暴与探索型任务 | AutoGen 系或 Microsoft Agent Framework | 会话轮转支持自由发言；生产部署需评估维护状态与后续框架 |
| 单 Agent 内部的多轮反思与自评 | 不使用框架 | 单次循环内调用两次模型即可完成 |
| 学习原理、原型验证或总代码量较小 | 自研 | 无依赖、行为透明；达到停损线后再迁移 |
| 需要跨框架互操作与 MCP 工具接入 | 先确认协议支持 | MCP（Model Context Protocol）负责工具连接，A2A（Agent2Agent Protocol）负责 Agent 互操作，各框架支持程度不同 |

## 用 LangGraph 重写编排流程

示例将检索员、计算员与回答员改写为图。\`retrieve\` 节点只查询数据，\`compute\` 节点计算结果，\`answer\` 节点组织回复；\`WorkState\` 集中声明字段。\`route_after_retrieve\` 检查 \`error\`，将失败导向 \`END\`，使异常留在状态中而不是中断进程。

\`\`\`python
# ta_langgraph.py —— 05 章动手:用 LangGraph 重写 02 章「检索员+计算员+回答员」编排 Demo
# 运行前提:pip install langgraph(联网,会一并装好 checkpoint 依赖)
# 离线降级:三个节点函数均为纯 Python,不装依赖时按 retrieve -> compute -> answer
#           顺序直接调用、把每次返回 update 进同一份 state dict,即得与 02 章等价的行为。
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

try:  # 兼容 LangGraph 新旧版本:MemorySaver 在新版本里叫 InMemorySaver
    from langgraph.checkpoint.memory import MemorySaver as Saver
except ImportError:
    from langgraph.checkpoint.memory import InMemorySaver as Saver

CLASS_AVG = 86.0  # 第三章班级平均分(教学统计)
GRADES = {        # 学员档案:{学员: 第三章三次练习成绩}(3.10.2.5 长期记忆的 dict 模拟)
    "xiaoming": [85, 90, 78],
    "xiaohong": [92, 88, 95],
}
DISPLAY = {"xiaoming": "小明", "xiaohong": "小红"}


class WorkState(TypedDict, total=False):
    """全图共享的显式状态:02 章里链式传递的 carried dict,在框架版里收敛成一张表"""
    question: str    # 学员原问
    learner_id: str  # 问的是谁
    scores: list     # 检索员产物
    avg: float       # 计算员产物
    gap: float       # 计算员产物(与班级平均分之差)
    answer: str      # 回答员产物
    error: str       # 任一步失败原因:失败进状态,而不是抛穿进程


def retrieve(state: WorkState) -> dict:
    """检索员节点:只查不算;真实场景换成一次带检索员 system prompt 的模型调用"""
    learner = state.get("learner_id") or ("xiaoming" if "我" in state.get("question", "") else "xiaohong")
    scores = GRADES.get(learner)
    if scores is None:
        return {"learner_id": learner, "error": "档案查无此学员: %s" % learner}
    return {"learner_id": learner, "scores": scores}


def route_after_retrieve(state: WorkState) -> str:
    """条件边:有 error 走 end(错误留在状态里可查),否则走 compute"""
    return "end" if state.get("error") else "compute"


def compute(state: WorkState) -> dict:
    """计算员节点:只算不查;算平均分与班级差距"""
    scores = state["scores"]
    avg = sum(scores) / len(scores)
    return {"avg": round(avg, 1), "gap": round(avg - CLASS_AVG, 1)}


def answer(state: WorkState) -> dict:
    """回答员节点:只组织语言;真实场景此处调用 LLM 生成个性化评语"""
    name = DISPLAY[state["learner_id"]]
    avg, gap = state["avg"], state["gap"]
    trend = "高于" if gap >= 0 else "低于"
    return {"answer": "%s,你第三章三次练习的平均分是 %s 分,%s班级平均分(%s 分)。"
                      % (name, avg, trend, CLASS_AVG)}


def build_graph():
    """把 02 章 plan() + for 循环改写成「图」:节点 = worker,边 = 数据流向"""
    builder = StateGraph(WorkState)
    builder.add_node("retrieve", retrieve)
    builder.add_node("compute", compute)
    builder.add_node("answer", answer)
    builder.add_edge(START, "retrieve")
    builder.add_conditional_edges("retrieve", route_after_retrieve,
                                  {"compute": "compute", "end": END})
    builder.add_edge("compute", "answer")
    builder.add_edge("answer", END)
    # checkpointer:每个节点执行后落一次检查点(按 thread_id 存取),
    # 断点续跑与回放的底座;人工介入可在此基础上用 interrupt() 挂起等人。
    return builder.compile(checkpointer=Saver())


def run_case(question, thread_id, learner_id=None):
    app = build_graph()
    inputs = {"question": question}
    if learner_id:
        inputs["learner_id"] = learner_id
    result = app.invoke(inputs, config={"configurable": {"thread_id": thread_id}})
    if result.get("error"):
        print("[失败态] %s" % result["error"])
        return result
    print("学员提问: %s" % question)
    print("交付   : %s" % result["answer"])
    print("状态快照: learner=%s scores=%s avg=%s gap=%s" %
          (result["learner_id"], result["scores"], result["avg"], result["gap"]))
    return result


if __name__ == "__main__":
    run_case("老师,我第三章的三次练习各多少分?", "ta-001")
    print()
    run_case("老师,查一下这位学员的三次成绩", "ta-002", learner_id="nobody")
\`\`\`

\`WorkState\` 将逐层传递的 carried dict 收敛为显式状态表。节点函数从接收并返回字典改为接收状态并返回增量更新。两个用例分别覆盖正常查询与档案不存在的失败路径。

两版代码量接近，差异集中在执行能力。自研版需要额外实现快照、恢复、条件路由与人工中断；框架版通过 checkpointer、条件边与 \`interrupt()\` 提供这些能力。三个线性 worker 的演示不需要完整框架，生产架构应依据流程复杂度与审计需求决定。

## 要点

- 框架接管执行层，设计层的拓扑、消息 schema、提示词与评测仍由应用负责。
- LangGraph 用状态图表达控制流，检查点与 \`interrupt()\` 支持恢复和人工介入。
- AutoGen 采用会话模型，适合开放式讨论；经典 API 由 AG2 延续，AutoGen 自 2025 年 10 月进入维护模式。
- 自研适合教学、原型和小规模流程；出现通用调度器、可配置 DAG 或持久化需求时，应重新评估框架。
- 框架降低执行复杂度，不修复协作设计缺陷。
`;export{e as default};
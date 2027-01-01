var e=`---
title: OpenAI Agents SDK 与 LangGraph、CrewAI、PydanticAI 的架构定位对比
date: 2026-09-03
category: ai-basics
summary: 以运行时原语、控制流、业务组织与工程契约为坐标，比较四类 Agent 框架各自优先解决的复杂度，并说明 OpenAI Agents SDK 的适用条件。
tags: [ai-agent, framework, openai-agents-sdk, architecture]
keywords: [运行时原语, 状态图, 类型契约, 框架选型, 控制流]
draft: false
---

Agent 框架选型经常退化为偏好投票：一部分人偏爱图结构，一部分人偏爱角色分工，另一部分人偏爱类型注解，最终按声量决定，并在数月后承担整合成本。四种框架的真实差异不在功能清单长度，而在于各自优先提出的问题。OpenAI Agents SDK 的起点既不是状态图，也不是角色团队或类型契约，而是现代 Agent 产品反复需要的运行时部件能否在一个框架内成套提供。

这一差异决定了选型判断的坐标。运行时原语、控制流、业务组织与工程契约属于不同层级的复杂度，框架的差别在于把哪一层作为第一性问题，以及由此形成的默认词汇。

## 默认词汇与第一性问题

OpenAI Agents SDK 的词汇表包括 tools、handoffs、guardrails、sessions、tracing、sandbox、realtime、voice。这套词汇并非从状态图中生长出来，也并非从角色团队或类型契约中衍生，而是从产品运行时反复出现的动作中提炼。其独特性因此不在某个单点功能，而在于把现代 Agent 产品最常见的运行时部件纳入同一种开发语言。

LangGraph 的词汇是 state、node、edge、checkpoint、interrupt、subgraph，它处理的是系统如何运转、如何暂停、如何从暂停处恢复。CrewAI 的词汇是 roles、tasks、crews、flows，它从职责归属与交接顺序建模。PydanticAI 的词汇是 output_type、deps_type、capabilities、usage limits，以及 graph 与持久化执行的渐进升级，它把 Agent 当成长期维护的 Python 组件。

## 与 LangGraph：运行时原语与状态图

LangGraph 更接近系统运行时的骨架，先解决「系统如何运转、如何停止、如何从停止处继续」。

| 维度 | OpenAI Agents SDK | LangGraph |
|---|---|---|
| 默认表达语言 | runtime primitives | state graph |
| 更接近什么 | 产品 runtime 底座 | 控制流与恢复内核 |
| 最强的主矛盾 | 原语拼装复杂度 | 状态与恢复复杂度 |
| 典型的第一张图 | triage、specialists、tools、sessions | states、nodes、checkpoints |

对照之下，LangGraph 优先处理系统如何运转，OpenAI Agents SDK 优先处理产品运行时需要哪些标准部件。当流程分支稀疏、状态数量有限时，图结构的收益有限；当流程分支复杂且需要显式中断与恢复时，状态图提供的控制力更难由原语组合替代。

## 与 CrewAI：运行时表达与业务组织

CrewAI 从「谁负责什么、按什么顺序交接」开始建模，协作被表达为 crew、task、role。OpenAI Agents SDK 从运行时标准部件出发，协作被表达为 handoff 与 agent-as-tool。两者的差别落在默认视角：CrewAI 关心业务角色与流程表达，OpenAI Agents SDK 关心运行时部件的统一行为。

选型的判断线可以用团队痛点来划定。若痛点是多入口、多专家、多工具与多会话如何统一，OpenAI Agents SDK 的回答更直接；若痛点是把业务职责与交接顺序讲清楚，CrewAI 的表达更自然。误用也会具体呈现：把纯顺序业务流程套进 handoff 结构，得到的是一组名为 specialist、实际按序执行的角色，trace 中看不到路由价值；把技术性原语塞进 crew 与 task 叙事，团队每次讨论都需要先翻译词汇。

## 与 PydanticAI：统一运行时与类型工程

PydanticAI 把 Agent 视为长期维护的 Python 组件，优先处理类型与依赖边界。一个更接近让产品跑起来的公共底层，一个更接近让服务写稳的工程底层，差别属于优先级而非水平。

这一差异在系统扩展时显现。把一个经过充分测试的 PydanticAI 服务扩展到同时支持 Web、语音与教师工作台时，类型系统本身并未变差，变化的是外部需求：新入口带来新的会话语义、新的审批点与新的观测需求，而这些内容不在类型表达的范围内。反向迁移同样成立：把一个快速演进的运行时产品交给对数据一致性要求严格的团队，对方会先要求契约，再讨论形态。

## 原语齐全作为独立路线

tools、handoffs、sessions 与 tracing 同时出现时，容易被视为功能更多。更准确的理解是：原语齐全背后是一条完整路线，把产品系统中最常用的 Agent 运行时结构统一起来，减少跨库胶水，并让调试、审批、会话、专家与沙箱共享同一套词汇。它节省的不只是若干条件分支，而是一整层平台整合复杂度。

选型信号由此变得可操作。适合采用该框架的情况包括：目标是产品而非单纯后端流程；需要多个专家，但不需要复杂状态图；需要统一的会话、护栏与追踪；需要支持 voice、realtime、sandbox、MCP 等多形态运行能力；不愿自行组装现代 Agent 运行时基础设施。相反，当主矛盾是显式状态恢复与复杂长流程分支、业务角色与任务组织、或类型化输出与依赖边界时，其他框架的优先级更匹配；团队若只需单 Agent 加少量工具，引入整套运行时也不划算。

## 适用条件与混合架构

从该框架的视角解释「不用 LangGraph」「不用 CrewAI」「不用 PydanticAI」，选型说明才具备依据：不用 LangGraph，是因为当前主要痛点是产品运行时胶水，希望先集齐 tools、sessions、guardrails、specialists 与 sandbox；不用 CrewAI，是因为主要痛点是多形态运行时，运行时统一比角色叙事更重要；不用 PydanticAI，是因为主要问题不是类型契约，而是产品能力需要快速形成统一运行时，并支持 voice、realtime、sandbox 与 hosted MCP。

| 维度 | OpenAI Agents SDK | LangGraph | CrewAI | PydanticAI |
|---|---|---|---|---|
| 先问什么 | 产品 runtime 需要哪些部件 | 状态怎么建模与恢复 | 角色与任务怎么组织 | 契约与依赖怎么稳住 |
| 最强吸引力 | 多形态能力快速到位 | 长流程可控可恢复 | 业务语义直白 | 工程可维护性 |
| 什么时候别选 | 卡在状态机或 typed 契约上 | 卡在运行时胶水上 | 卡在通用原语上 | 卡在多终端形态上 |

复杂度本身是分层的：运行时基础设施构成一层，显式控制流或业务组织骨架构成另一层。成熟架构往往混合两者，用 OpenAI Agents SDK 统一 tools、sessions、guardrails、sandbox 与 voice 的行为，再在更高层通过流程设计与审批制度约束系统。选型讨论应聚焦于哪一层需要先稳定，答案会随产品阶段变化；框架误选通常源于对当前主要复杂度的误判，而非对框架能力缺乏了解。
`;export{e as default};
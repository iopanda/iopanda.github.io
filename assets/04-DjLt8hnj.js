var e=`---
title: Haystack 的显式路由与工具感知检索
date: 2026-09-03
category: ai-basics
summary: 说明 Haystack 如何以 ConditionalRouter 和显式循环表达动态流程，并将工具感知检索的分派条件纳入图结构。
tags: [framework, rag, retrieval, haystack, routing, agentic-pipeline, tools]
keywords: [Haystack, 条件路由, 工具感知检索, 智能体流水线, 上下文来源]
draft: false
---

“该查询课程内容还是学生手册”，许多团队的第一版实现将判断写入 prompt：涉及成绩时走规则，涉及概念时查资料。规则最初可能只有两条，随后扩展为十余行条件描述，模型仍会出现无规律的误判。问题在于分支没有被建模为可测试的对象。

Haystack 以 pipeline 为基础，同时支持 loops、branches 与 conditional logic，README 也提到 agent workflows。\`ConditionalRouter\` 将条件路由实现为正式 component，使分支判断进入图结构。

## 动态性与可预测性

agentic 常被理解为模型自主决定执行路径，链路不再可预测。Haystack 的路径不同：骨架仍是 pipeline，部分节点执行动态判断，但 loops、branches 与 routes 必须显式声明。其保留的属性包括可追踪、可调试、可替换与可评测。动态性来自图结构，而非提示词。差异在故障时显现：图结构可以指向具体节点说明判断错误，纯提示词实现只能依据输出推测。loops 的存在表明框架支持迭代：召回不足时再次检索，生成结果未通过检查时回退重试。轮次被显式定义，因此可以压测、设置上限并在超预算时告警。

## 路由节点的构成

\`ConditionalRouter\` 的路由由 condition、output、output_name 与 output_type 定义。条件与输出使用 Jinja2 表达；节点依据输入 kwargs 选择不同输出通道；passthrough 支持将复杂对象原样传递到后续路径。动态决策因此成为路由节点，而提示词中的判断语句无法提供同等保证。路径选择的原因与未选路径的依据可以检查，条件可以单独测试，路由下游可以接入完全不同的检索链，上游无需改动。这一结构与普通函数调用存在差别：路由条件只依赖显式传入的变量，因此行为可以复现；未选中的分支不会执行，资源消耗也只发生在被选中的路径上。对于需要按问题类型分别运维的检索系统，这种隔离比集中在 prompt 中的隐式规则更容易审计。条件以模板编写，因此可以单元测试、代码评审与版本对比。写死在 system prompt 中的判断规则缺少 diff 与回滚点。

## 显式路由与分支蔓延

实际 RAG 系统很快会遇到几类判断：查询属于 FAQ 还是规则问题；应采用 BM25 还是 embedding；召回数量不足时是否扩大搜索；是否需要调用外部工具。缺少显式 route 时，这些判断会分散到 prompt、if/else 与辅助函数中。数月之后，请求经过的判断路径难以还原，新增规则的副作用也难以评估。路由组件化可以抑制这种蔓延。

组合数量也会迅速增长：三类问题、两种检索策略与是否扩写的组合即产生十二条路径。用 if/else 实现十二条路径会增加维护风险；用图表达则是一个 router 加三条链，扩展只需增加一条边。

## 工具感知检索的边界

Haystack 同时提供 pipelines、agents 与 workflows。在复杂系统中，retrieval chain 可以包含 document retriever、web search、database lookup、skill 或 tool 调用以及 memory retrieval。检索此时超出向量库 top-k 的范围，重点转为为当前回答选择合适的上下文来源。工具数量不是关键，路由与边界才是：哪些查询查文档、哪些查数据库、哪些先扩写再检索、哪些转人工或进入另一条 toolchain。

以“该课程是否有先修要求”为例，答案可能位于课程简介、培养方案或教务系统字段中，三种来源对应三种获取方式。单一 prompt 无法稳定覆盖这类分发，显式 route 则把选择变成可检查的条件。

## 流程分叉与查询分派

| 维度 | Haystack | LlamaIndex |
|---|---|---|
| 动态决策主要写在哪 | pipeline、component、route 组成的图 | query object 家族 |
| 更像什么 | 流程级路由 | 查询级路由 |
| 最适合什么 | 多链路的检索系统 | 多查询对象的知识系统 |

同样是 routing，Haystack 更接近流程级分叉，LlamaIndex 更接近查询对象分派。测试“不同问题走不同链路”时，这一差异较为明显。选择框架前需要判断任务是针对不同查询选择知识对象，还是针对不同流程选择下游链路。

课程助教是典型场景：FAQ 走检索链，课程概念走内容链，规章条款走 policy 链，涉及成绩与隐私的请求进入审批或人工流程。四条路径用 ConditionalRouter 即可表达，无需首日引入完整 agent framework。若某条路径的误判率明显偏高，只需修改对应条件，其余三条不受影响。

常见的遗漏是只测试生成而不测试路由。路由一旦判断错误，后续链路会基于错误上下文持续工作，输出仍然可能显得自信。路由条件因此需要与检索质量相同的一组测试用例。
`;export{e as default};
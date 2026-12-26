var e=`---
title: LlamaIndex 查询链路：检索器、后处理、路由与答案合成
date: 2026-09-03
category: ai-basics
summary: 拆解 LlamaIndex 查询引擎的对象边界，说明检索器、节点后处理、响应合成、查询路由与子问题分解各自的职责、代价和适用场景。
tags: [framework, rag, retrieval, llamaindex, retriever, query-engine, router, rerank]
keywords: [检索器, 查询引擎, 节点后处理, 重排, 查询路由, 响应合成]
draft: false
---

检索增强生成系统的一种常见误判，是把检索视为一次 top-k 查询，把生成视为对上下文的默认调用。这种压缩使召回错误与合成错误混在一起，评测指标下降时无法判断问题出在取回内容还是答案组装。LlamaIndex 的对象层对此作了显式拆分：\`RetrieverQueryEngine\` 将 retriever、response synthesizer 与 node postprocessors 作为独立字段，\`RouterQueryEngine\` 将 selector、候选 query engine 与 summarizer 分离，\`SubQuestionQueryEngine\` 再把复杂问题分解为子问题并交给不同的查询引擎工具。

本节沿这条链路说明四层职责的机制与边界，并讨论路由、子问题分解在实际系统中的代价。

## 查询链的职责划分

拆层的直接收益是职责清晰。retriever 负责取回节点，node postprocessor 负责对取回的节点做过滤、重排与压缩，response synthesizer 负责依据查询与节点合成最终输出。三者对应三个依次回答的问题：取回什么，取回后如何筛选，以及如何组织成可读的答案。检索不等于答案生成，取回充分的证据也不等于答案完成。

\`RetrieverQueryEngine\` 的构造几乎就是这条链路的字面表达。它接收一个 \`BaseRetriever\`、一个可选的 \`response_synthesizer\` 和一组 \`node_postprocessors\`，并在 \`_query()\` 中组合 \`retrieve()\` 与 \`synthesize()\`。这一结构说明，一个可用的 RAG 系统依赖三层同时成立，单独替换 embedding 模型并不能弥补后处理或合成层的缺陷。

## 节点后处理与上下文质量

\`_apply_node_postprocessors()\` 作为独立方法存在，表明初始召回结果通常不足以直接进入生成。典型操作包括重排（rerank）、相似度过滤、关键词过滤、去重、压缩、格式整理与引用增强。LlamaIndex 为这些操作提供了对应组件，例如 \`LLMRerank\`、\`SentenceTransformerRerank\`、\`SimilarityPostprocessor\`、\`KeywordNodePostprocessor\` 与 \`SentenceEmbeddingOptimizer\`。

后处理层常被忽略，团队持续替换 embedding 模型而保持 postprocess 为空，结果是召回内容大致相关，但排序错误、上下文混入无关段落，关键证据被推到窗口边缘。上下文窗口有限时，增加 top-k 会把弱相关段落一并带入，真正相关的段落被稀释。过滤与压缩应当先于盲目扩大召回数量；去重同样必要，同一段内容在多个索引中重复命中，会人为放大其权重。

## 响应合成的独立边界

\`get_response_synthesizer()\` 表明生成环节同样被抽象。查询与节点不会被直接交给某个不可配置的调用，而是经过可选的 response mode、prompt 模板、结构化输出类型，以及异步、流式与多模态形态。常见的 response mode 包括 \`refine\`、\`compact\`、\`tree_summarize\`、\`simple_summarize\`、\`no_text\` 等，它们在调用次数、上下文占用与摘要质量之间作不同取舍。

这一层的独立价值在于把检索质量与答案合成质量变成两个可分别优化的对象。输出错误时，架构层面的回答可以明确指向召回不足或合成失真；缺少这种区分，调优只能依赖试错。合成层同时决定引用的呈现方式：同一批节点按段落拼装并附编号引用，与按句子回指来源，其可核查性不同。将这类决策放入 synthesizer，切换消费场景时的改动范围可控。

## 查询路由与多知识域

\`RouterQueryEngine\` 依据 selector 与每个候选 query engine 的元数据，从多个候选中选择一个执行查询。它针对的是查询与知识域的分布差异：并非所有问题都适合落在同一个索引上，也不是所有知识域都应混入一个向量库。课程助教中，课程内容问答应查询讲义，规则咨询应查询课程规则，涉及成绩边界的敏感问题应进入审批链路。三类问题共享同一个 top-k 时，元数据过滤条件会持续增加，最终难以说明答案来自哪个域。

| 问题类型 | 处理方式 | 关键动作 |
|---|---|---|
| 普通课程问答 | \`RetrieverQueryEngine\` | 常规召回、重排与后处理 |
| 规则与政策咨询 | 独立 query engine，由 \`RouterQueryEngine\` 选择 | 强调原文依据与引用 |
| 比较与综合复习 | \`SubQuestionQueryEngine\` | 分解子问题、分别检索、汇总结果 |

## 子问题分解的代价

\`SubQuestionQueryEngine\` 先生成若干子问题，为每个子问题绑定目标 query engine，分别执行后再由 response synthesizer 汇总。这一结构已经接近 agentic retrieval，区别在于它仍位于 query engine 的对象体系内，没有进入独立的 agent framework。适用问题包括比较与对照、多文档汇总、跨知识域的组合查询，以及需要分派到不同索引的复杂问答。

分解并非无成本。一次分解会带来多轮检索与多次合成，延迟与 token 消耗同时上升，因此更适合离线复习、深度咨询等可以接受等待的场景。将“概念定义”这类单点问题送入分解流程，属于对工具的误用。

与 Haystack 的对比体现的是表达方式的差异。Haystack 同样具备路由与分支能力，但它从 pipeline 出发，将复杂检索表达为流程编排；LlamaIndex 从对象出发，将路由与子问题继续表达为查询对象家族的扩展。两条路线都能实现多阶段检索，差别在于复杂度的组织方式：前者围绕管道图，后者围绕查询对象。

单个 retriever、单个 top-k、单个 prompt 在早期通常足够。问题在于查询类型开始分化后，系统能否沿 retriever → router → sub-question 的路径扩展，这决定了后续是重建还是增量演进。

## 要点

- 检索器、后处理与响应合成承担不同职责，分层使召回错误与合成错误可以分别定位。
- 初始召回通常需要重排、过滤与压缩，盲目扩大 top-k 会稀释有效上下文。
- 响应合成是可配置的独立层，其 response mode 与模板决定调用次数、上下文占用与引用形式。
- 多知识域查询需要路由，\`RouterQueryEngine\` 把域边界显式化为对象关系。
- 子问题分解提升复杂查询的覆盖面，同时增加检索轮次、延迟与 token 开销。
`;export{e as default};
var e=`---
title: MLflow 的平台边界：面向传统 ML 与 GenAI 的统一治理
date: 2026-09-04
category: ai-basics
summary: 当传统模型、Agent、prompt 与 trace 共存于同一组织时，MLflow 试图提供统一的 AI 工程治理面，而非单一的 LLM 观测工具。
tags: [framework, evaluation, observability, mlflow, architecture]
keywords: [MLflow, AI 工程平台, 模型注册表, 统一治理, 实验追踪]
draft: false
---

「上个季度上线了哪些模型，由谁批准，线上表现如何」，这一问题在许多组织中需要依次查询三个系统、询问两个人，再拼合一份缺乏签字依据的汇总。推荐模型仍在调度器上运行批处理任务，Agent 的 trace 存放在另一个面板，prompt 保存在某位成员的编辑器中，模型版本记录在一张共享表格里。各模块单独运行尚可维持，合并之后却无一人对全局负责。

MLflow 的 README 将自身定位为 The Open Source AI Engineering Platform for Agents, LLMs & Models。这一表述的关键在于 agents、LLMs 与 models 被置于同一平台主语之下。主语改变后，首要问题也随之改变：关注的不是某个 LLM 应用如何被观测，而是在传统 ML、LLM、Agent、prompts、traces、evals 与 models 同时存在时，如何把它们纳入同一套治理。

## 平台主语的扩张

多数 LLM 平台围绕 traces、evals、prompts 与 feedback 四项能力构建，产品叙事集中在单个 LLM 应用的开发、观测与评估。MLflow 覆盖这四项能力，同时列出更长的清单：agents、LLMs、ML models、experiment tracking、model registry、deployment、observability、evaluation、prompt optimization 与 AI Gateway。

清单长度并非关键，各项功能所处的层级才是。experiment tracking 与 prompt optimization 并列，model registry 与 AI Gateway 并列，这说明该平台以广义 AI 工程工作面（operating surface）自居，而非针对某类对象设计的专用工具。

工具可以只服务一类对象，功能列表依然可以写得详尽；平台则必须先界定管辖对象，再讨论单项能力的深度。工具的边界由对象定义，平台的边界由治理需求定义。

## 双平台分裂的形成过程

很少有团队在初期就决定维护两套系统。分裂通常逐步形成：既有模型仍需 tracking 与 registry，新的 Agent 需要 trace、eval 与 prompt 管理，权限、成本与部署记录各自归属不同工具。每一类需求都有现成方案，接入到第三四个工具时，组织才意识到自己同时运行着两套语义不通的平台。

代价主要体现为人力而非许可费用。同一份评估结论需要在两个系统中各记录一次，账号与权限需要对齐两次，审计时口径不一致还需人工解释。更隐蔽的损失是资产无法流动：旧模型的一次实验与新 Agent 的一条 trace 本可相互参照，分处两个系统则不会产生交集。

权限与成本最容易被遗漏，因为它们不属于任何单一模型。既有模型的推理成本记在 A 平台的用量报表，Agent 的 token 消耗记在 B 平台，月度汇总只能依赖人工对两份导出表格求和；同一名数据科学家在两套系统中持有两份角色，人员离职时遗漏一侧往往不会立即被发现。这些环节一旦分裂，审计便从查询变为拼接。

MLflow 的路线是把两部分纳入同一治理面，使传统 ML 与 GenAI 共享一个主语。

## 扩张发生在平台层

如果扩张仅停留在表层，README 应仍以 run、metrics 与 models 为主，最多补充一句对 LLM 的支持。当前 tracing、evaluation、prompt registry 与 AI Gateway 与上述能力并列呈现，表明变化发生在平台主语层面。

扩展顺序同样清晰：从 model lifecycle 扩展到 application lifecycle，再扩展至 agent 与 GenAI workflows。前者提供了 registry、deployment 与权限的成熟语义，后者引入了 trace、prompt 与 eval 等新对象类型。两类对象最终落在同一套命名与同一本账目之下，构成「统一」在工程层面的含义。

AI Gateway 出现在同一清单中，说明平台把模型调用的入口也视为自身职责：不仅记录事后调用，也在调用发生处留下痕迹。仅负责观测的工具没有理由管理入口；治理面必须包含这一位置，否则账目的第一页将无法填写。

## 四条相邻路线

| 框架 | 首要问题 | 相对 MLflow 的位置 |
|---|---|---|
| Langfuse | 如何把 LLM 产品的工程面收进平台 | MLflow 更宽，覆盖传统 ML 与 GenAI 的共同治理 |
| Phoenix | 如何开放地开展 trace 与 eval 诊断 | MLflow 更接近统一的工程平台 |
| promptfoo | 如何实施 CI 风格的 AI 测试 | MLflow 是平台底座，而非专用回归 harness |
| DeepEval | 如何以 code-first 方式编写 eval 测试 | MLflow 偏向组织级平台，而非代码测试库 |

四条路线的差异常被概括为 LLM-native 程度，更准确的表述是平台边界不同。以测试为主语的路线在断言与 CI 上更为直接，以诊断为主语的路线在开放性与可视化上更为深入，以平台为主语的路线需要同时承担 registry、部署、权限与多人协作，代价是单项能力不及专用工具。选型时仅比较功能表容易得出「差异不大」的结论；真正需要比较的是主要矛盾落在哪个环节。

## 进入该路线的信号

组织同时存在传统 ML 与 GenAI，是最直接的信号。已经使用 MLflow、并希望把 LLM 与 Agent 纳入同一平台，也属于典型情况，在原有基础上扩展比新建一套成本更低。其余三项信号体现为拒绝分裂：governance、registry 与 deployment 不应各有一套；评估与 tracing 需要进入更大的 AI 生命周期，而非停留在面板；团队需要统一平台，而非某款单点工具最强的功能。

还有一个比功能对照表更有用的自检问题：列出组织内同时存在的 AI 资产，包括传统模型、LLM、Agent、prompts、datasets、traces 与 registry，然后回答一个问题，当前缺少的是 LLM-native 平台，还是统一的 AI 工程治理面。答案确定后，应当寻找工具还是底座也就随之确定。
`;export{e as default};
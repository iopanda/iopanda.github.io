var e=`---
title: 一个企业级AI Agent的落地历程
date: 2026-04-13
category: tech-notes
summary: 回顾FrankAI企业级AI Agent从深夜原型到平台的演进历程，详解去MCP、对话级沙箱、自进化知识库、密钥管理、可观测性与多租户等设计决策。
tags: [AI Agent, 企业架构, 工程实践, 产品演进]
keywords: [FrankAI, MCP, 沙箱隔离, 可观测性, 多租户]
draft: false
---

> 从一个深夜的念头，到覆盖整个软件开发流程的企业级平台——这是 FrankAI 从 0 到 1 的真实故事。

---

## 痛点

2025年下半年，我们团队在探索 AI 落地时，几乎所有人都在做同一件事：**接 MCP（Model Context Protocol）**。

逻辑上很自然：内部有哪些系统，就给 AI 接哪些工具。代码仓库要一个 MCP，需求管理平台要一个 MCP，部署系统要一个 MCP，文档平台要一个 MCP……

问题随之而来。

内部系统的迭代速度极快，接口说变就变，字段说加就加。每一次系统升级，对应的 MCP 就得跟着改。团队里的工程师在"给 AI 配工具"这件事上花了大量精力，却始终追不上业务系统的变化节奏。

更深层的困境是：**MCP 本质上是一个有限工具集**。你只能让 AI 用你预先定义好的工具，超出工具集范围的事情，它什么都做不了，哪怕那件事对人类来说极其简单。

这就像给一个聪明人配了一箱固定工具，然后告诉他：你只能用这些。

---

## 深夜的灵感

2025 年 11 月 3 日深夜，我躺在床上刷手机，突然脑子里冒出一个想法：

> **Claude Code 都可以自己写代码来完成任务了，为什么还要 MCP？**

MCP 的本质是"提前把工具准备好"。但如果 AI 本身就能写代码、跑代码——那它不就天然拥有无限工具了吗？想调用哪个系统的 API，现场写；想处理什么数据，现场算；想操作哪个文件，直接干。

**不是给 AI 配工具，而是让 AI 成为会用工具的工程师。**

这个想法让我兴奋得睡不着，爬起来开始 vibe coding。两个小时后，一个最小可运行原型出现了：

![原型架构 v0](/media/posts/enterprise-ai-agent-journey/diagrams/v0-prototype.png)

功能很简陋，但它跑起来了。更重要的是，它验证了核心假设：**AI 不需要预置工具，它可以现场造工具。**

一周后，内部 PoC 分享会，这个原型获得了意外热烈的反响。项目得以继续。

---

## 三次蜕变

从那个深夜的原型，到今天的企业级平台，FrankAI 经历了三次关键蜕变。

### v1：从"进程调用"到"真正的 Agent"（2025 年 12 月）

原型阶段直接调用 Claude Code 进程，这在工程上存在明显的可靠性和可控性问题。正式版用 **Claude Agent SDK** 替代了进程级别的调用，彻底改变了系统的架构基础。

同时，这个版本确立了几个核心设计：

- **沙箱模型**：每次对话运行在独立的容器环境中，对话结束即销毁
- **自进化知识库**：每次对话结束后，系统自动提取知识点写回知识库
- **用户画像分析**：分析用户的特征和偏好，让模型能更了解如何与用户沟通

### v2：走向企业级（2026 年 2 月）

有了用户就有了企业诉求。v2 补全了企业级平台必须具备的能力：

- **SSO**：集成 Keycloak，打通公司统一身份认证
- **Tracing**：接入 Langfuse，完整记录每一次 Agent 行为
- **Cost Management**：通过 LiteLLM 实现精细化的 Token 消耗追踪和成本归因

### v3：打破数据孤岛（2026 年 3 月）

v3 的核心是 **FrankData**——一个基于 AI 的无代码数据库系统。

用户可以用自然语言指挥 Agent 完成 ETL 过程：抓数据、清洗、聚合，然后存入统一的数据库，供后续可视化和分析使用。同时，v3 引入了多租户支持，不同团队可以在同一个平台上彼此隔离地运行。

---

## 架构解剖

下面是 FrankAI 当前的整体架构全貌：

![FrankAI 整体架构](/media/posts/enterprise-ai-agent-journey/diagrams/arch-overview.png)

整个系统运行在 Kubernetes 上，各组件分 namespace 隔离，通过 Ingress 统一对外暴露。

---

## 七个核心设计决策

### 1. 去 MCP：让 Agent 真正自由

这是 FrankAI 最根本的架构决策。

每个 Sandbox Pod 启动后，运行的是拥有完整工具权限的 Claude Agent SDK：文件系统读写、Shell 命令执行、Python 脚本运行、任意网络请求——**全部放开**。

![去 MCP 对比](/media/posts/enterprise-ai-agent-journey/diagrams/mcp-comparison.png)

当内部系统更新接口时，不需要修改任何 MCP 配置。Agent 会自己读文档、自己写调用代码、自己处理响应格式变化。这才是真正的"指哪儿打哪儿"。

### 2. 沙箱模型：对话级隔离

每次对话请求，FrankAI 都会在 Kubernetes 上创建一个全新的 Job Pod。对话结束，Pod 立即销毁。

![沙箱模型：对话级隔离流程](/media/posts/enterprise-ai-agent-journey/diagrams/sandbox-flow.png)

这个设计解决了两个关键问题：

**安全性**：每次对话的运行环境是全新的，不同用户、不同对话之间完全隔离，一次出问题不会污染其他对话。

**状态管理**：Pod 是无状态的，但通过挂载共享 PVC，同一个 Session 的多次对话可以共享文件目录。Agent 在第一轮写的文件，第二轮可以继续使用。

\`\`\`
PVC 存储结构：

/volumes/
  └── {projectId}/
        ├── sessions/
        │   └── {sessionId}/     ← Agent 的工作目录（跨对话持久化）
        │       ├── fetch_data.py
        │       └── result.json
        ├── knowledge/            ← 知识库本地副本
        └── tools/                ← 预置 Skill 文件
\`\`\`

### 3. 自进化知识库：会学习的记忆

AI 模型的知识是固化的，截止于训练数据的时间。但企业内部的知识每天都在更新：新的架构设计、新的接口规范、新的业务规则。

FrankAI 的知识库系统形成了一个自我强化的闭环：

![自进化知识库](/media/posts/enterprise-ai-agent-journey/diagrams/knowledge-loop.png)

每一次有价值的对话，都成为知识库的养料。用的越多，知道的越多，做得越好。

### 4. 密钥管理：最小权限的守护

企业 Agent 必然要接触敏感凭据：数据库密码、第三方服务 Key、内部系统 Token。如何安全、优雅地管理这些密钥是个严肃的工程问题。

FrankAI 设计了三层密钥体系：

![密钥管理三层优先级](/media/posts/enterprise-ai-agent-journey/diagrams/secret-layers.png)

**关键设计**：密钥不以环境变量形式注入（避免子进程泄露），而是通过系统提示词传递给 Agent，并附带明确指令："使用这些凭据完成任务，不要在输出中暴露它们。"

同时，所有密钥的 API 响应永远不返回 \`value\` 字段——查询密钥只能看到它存在，看不到它的内容。这是最小权限原则在 API 设计层面的体现。

### 5. 跟踪与审计：可观测的 AI 行为

Agent 在做什么？花了多少钱？谁在用它做什么？这些问题在传统软件系统里很容易回答，但在 AI 系统里需要专门设计。

FrankAI 构建了四层可观测性：

![四层可观测性栈](/media/posts/enterprise-ai-agent-journey/diagrams/observability-stack.png)

在一个 Langfuse 仪表盘里，你可以看到：某个用户今天发起了 23 次对话，其中 15 次是代码生成，5 次是代码审查，花费了 $0.43，平均每次对话 token 消耗 2,100。这才是真正可管理的 AI 系统。

### 6. API 化：无限扩展的接口

FrankAI 对外暴露的是 **OpenAI 兼容的 Chat Completions API**——这是一个聪明的选择。

\`\`\`
POST /api/v1/chat/completions
{
  "model": "frankai-claude-sonnet",
  "messages": [{ "role": "user", "content": "帮我审查这个 PR" }],
  "stream": true
}
\`\`\`

这意味着任何支持 OpenAI 协议的 AI 前端——ChatBox、LibreChat、Open WebUI，乃至自研应用——都可以接入 FrankAI，无需改造。

同时，FrankAI 通过请求头扩展了协议，实现了企业特有能力：

| 请求头 | 作用 |
|--------|------|
| \`x-channel-id\` | 加载频道级上下文 |
| \`x-frankai-session\` | 绑定持久化工作目录 |
| \`x-frankai-secrets\` | 注入临时密钥 |
| \`x-frankai-rules\` | 注入行为规则 |
| \`x-frankai-knowledge-base\` | 指定知识库 |

**标准协议对外，私有能力向内**——这是一个成熟平台应有的接口设计哲学。

### 7. 多租户：清晰的边界

v3 引入的多租户模型以 **Project** 为隔离单元：

![多租户模型](/media/posts/enterprise-ai-agent-journey/diagrams/multi-tenant.png)

变量、密钥和规则都有三个作用域：用户级、项目级、频道级，运行时按优先级合并。同一个人在不同项目下，Agent 的行为上下文完全不同。Slack 集成也实现了"一个 Workspace，多个 Project，按频道路由"。

---

## FrankData：用自然语言操作数据

v3 最有意思的新能力是 FrankData——一个让 Agent 充当数据工程师的系统。

传统 ETL 需要写 SQL、写脚本、配管道。FrankData 把这个过程变成了对话：

![FrankData 自然语言 ETL](/media/posts/enterprise-ai-agent-journey/diagrams/frankdata-chain.png)

底层支持 PostgreSQL（OLTP）、ClickHouse（OLAP）、MongoDB（文档型），数据集的 schema 由用户定义，Copilot 负责"翻译"自然语言为对应的查询和写入操作。

---

## 成绩单

一些真实数字：

- **0 → 100 用户**：只花了一周时间
- **日活跃率**：稳定在 50% 以上（对于内部工具来说，这是相当高的数字）
- **能力覆盖**：需求理解、系统设计、代码实现、代码审查、自动化测试、部署到测试环境、文档生成、文档批改……几乎覆盖了完整的软件开发链路

一个工具能做到日活 50%，说明它真正解决了用户的问题，而不是新鲜感驱动的短暂使用。

---

## 几点思考

回顾这段历程，有几个认知贯穿始终：

**Agent 不是聊天机器人的升级版，是一种新型的软件范式。** 它的核心不是"更智能的回答"，而是"能够采取行动"。当 AI 能够写代码、执行代码、调用 API、操作文件，它就从一个顾问变成了一个协作者。

**去除不必要的中间层永远是正确的工程直觉。** MCP 不是坏设计，但如果底层 Agent 本身就能动态生成工具，那维护一套静态的工具描述文件就是额外的负担。当底层能力足够强时，上层的封装反而变成了限制。

**企业级不是功能的堆砌，是治理能力的体现。** SSO、多租户、可观测性、密钥管理——这些听起来无聊的东西，才是一个工具能不能在企业里活下去的关键。能力再强，没有审计、没有权限、没有成本追踪，管理层就没有办法放心让它运行。

**自进化是长期价值的来源。** 任何 AI 系统，如果只靠模型本身的知识，都有一个天花板——训练数据截止日。能从每一次使用中学习、积累、沉淀的系统，才有复利效应。

---

FrankAI 还在持续演进。但从那个 11 月深夜爬起来写的两小时原型，到今天覆盖日常所有工程工作的企业平台，这段历程本身就是一个关于 AI Agent 的最好注脚：

**当你给 AI 足够的空间去行动，它能做的，远比你想象的多。**

---

*本文作者是 FrankAI 的设计者与开发者。文中所有架构图均为概念示意，不含实际代码。*
`;export{e as default};
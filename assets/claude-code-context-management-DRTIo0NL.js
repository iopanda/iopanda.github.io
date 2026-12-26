var e=`---
title: Claude Code 上下文管理机制深度解析
date: 2026-04-07
category: tech-notes
summary: 基于源码解析Claude Code如何通过初始上下文、Token计量、自动压缩、会话记忆与子智能体隔离来管理有限上下文窗口。
tags: [Claude Code, 上下文管理, AI Agent, 源码分析]
keywords: [上下文窗口, 自动压缩, 提示缓存, Session Memory]
draft: false
---

> 本文基于对 Claude Code 源代码的深入分析，聚焦于它如何在有限的上下文窗口内，优雅地管理复杂的多轮对话与任务拆分。

---

## 一、为什么上下文管理是核心问题？

大语言模型有一个天然的限制：上下文窗口（Context Window）。无论是 200K 还是 1M token，总有填满的时候。对于 Claude Code 这类需要长时间运行、处理大型代码库的 AI 编程助手来说，如何在有限的"记忆空间"里高效工作，直接决定了用户体验的上限。

Claude Code 对这个问题的解法并不是单一的技巧，而是一套多层次的架构设计。

---

## 二、上下文的来源：系统初始化阶段

每次对话启动时，Claude Code 会先组装一份"初始上下文包"，注入到系统提示中。这个过程发生在 \`/src/context.ts\`，分为两部分：

### 系统上下文（System Context）

\`\`\`
Git 状态（当前分支、最近提交、工作区变更）
├── 截断至 2000 字符以内
└── 用于让模型理解当前代码状态

系统提示注入（Cache Breaker）
└── 用于实验性功能的缓存破坏机制
\`\`\`

### 用户上下文（User Context）

\`\`\`
CLAUDE.md 文件（自动发现）
├── ~/.claude/CLAUDE.md（全局用户偏好）
├── 项目根目录/CLAUDE.md（项目规范）
└── 子目录中的 CLAUDE.md（局部约定）

当前日期
└── 注入为 currentDate 字段
\`\`\`

**设计亮点**：这两个函数都使用了 \`memoize\`（结果缓存），意味着在同一次会话中，无论调用多少次，都只会执行一次实际的文件读取和 git 命令。这是一个典型的以空间换时间的优化。

---

## 三、对话历史的维护机制

### 消息结构

Claude Code 的每条消息都是一个带有 \`uuid\` 的结构化对象，类型为区分联合（Discriminated Union）：

\`\`\`
Message
├── UserMessage（用户输入）
├── AssistantMessage（模型输出）
├── SystemMessage（系统消息）
└── AttachmentMessage（附件，如技能/MCP 指令）
\`\`\`

每条消息自带 \`timestamp\`，支持按会话和项目粒度检索历史记录。

### 粘贴内容的特殊处理

当用户粘贴大段代码时，Claude Code 不会将全文直接存入消息流，而是使用引用机制：

\`\`\`
原始内容 → 存储为独立对象 → 消息中保留引用占位符
                              ↓
                    [Pasted text #1 +10 lines]
                    [Image #2]
\`\`\`

在实际发送 API 请求时，再将引用展开为完整内容。这样避免了历史记录在内存中反复膨胀。

---

## 四、Token 计量：知道自己"吃了多少"

### 多后端 Token 计数

Claude Code 支持三种 API 后端（Anthropic 直连、AWS Bedrock、Google Vertex），每种后端的 token 计数接口不同，统一封装在 \`/src/services/tokenEstimation.ts\` 中。

Token 用量的精确追踪包含四个维度：

| 字段 | 含义 |
|------|------|
| \`input_tokens\` | 本次输入消耗 |
| \`output_tokens\` | 本次输出消耗 |
| \`cache_creation_input_tokens\` | 写入提示缓存的 token |
| \`cache_read_input_tokens\` | 命中提示缓存的 token |

### 上下文窗口大小的动态解析

\`\`\`
优先级（从高到低）：

1. 环境变量 CLAUDE_CODE_MAX_CONTEXT_TOKENS（内部测试用）
2. 模型名称中含 [1m] 后缀 → 100 万 token
3. 模型能力表查询（getModelCapability）
4. Beta 标志 + 模型支持检测
5. 默认值：200,000 token
\`\`\`

---

## 五、上下文压缩：自动与手动的双轨机制

这是 Claude Code 最核心的"续命"机制。当消息积累到一定程度，就必须对历史对话进行压缩。

### 自动压缩（Auto-Compact）

触发条件：当前 token 用量 ≥ 上下文窗口大小 − 13,000

压缩优先级如下（按成本从低到高）：

\`\`\`
第一选择：Session Memory 压缩
  └── 将已经提取到 session memory 文件的内容从消息流中剥离
  └── 轻量级，不需要额外的 LLM 调用

第二选择：Microcompact
  └── 识别并删除低价值的消息块
  └── 在完整摘要前做一次"减脂"

第三选择：完整摘要压缩
  └── 调用 LLM 对整个对话历史生成摘要
  └── 用摘要替换原始消息，大幅缩减 token 占用
\`\`\`

**图片预处理**：压缩前，所有消息中的图片内容会被替换为 \`[image]\` 文本占位符，防止压缩请求本身就超出 token 限制。

### Session Memory（对话记忆提取）

这是一个在后台持续运行的"秘书"机制，位于 \`/src/services/SessionMemory/sessionMemory.ts\`。

**触发条件**（满足其一）：
- Token 数量 AND 工具调用次数双双超过阈值
- Token 数量超过阈值，且最后一轮没有工具调用

**工作方式**：
\`\`\`
对话进行中
    ↓
后台提取关键信息
    ↓
写入 .claude/session-memory.md
    ↓
后续压缩时优先剥离已入库内容
\`\`\`

这相当于 Claude Code 自己在边工作边做笔记，笔记会随时被用来给后续的对话"补课"。

---

## 六、任务拆分时的上下文处理

这是整个架构中最精妙的部分。当 Claude Code 使用 \`Agent\` 工具将大任务拆分给子智能体时，上下文的隔离与传递是一个核心挑战。

### AsyncLocalStorage：并发隔离的关键

Claude Code 支持同时运行多个智能体（用户可以用 Ctrl+B 将当前任务放到后台，开启新对话）。如果用全局状态管理，多个并发智能体会互相污染上下文。

解决方案是 Node.js 的 \`AsyncLocalStorage\`：

\`\`\`
主智能体（Agent A）
├── AsyncLocalStorage { agentId: "A", sessionId: "xxx" }
└── 触发 runWithAgentContext(contextA, fn)

子智能体（Agent B）
├── AsyncLocalStorage { agentId: "B", parentSessionId: "xxx" }
└── 触发 runWithAgentContext(contextB, fn)
\`\`\`

每个智能体的上下文沿着它的异步调用链传播，不会泄漏到其他智能体的执行链中。

### Fork 子智能体：最大化提示缓存命中

当多个子智能体需要并行处理同一批任务时（例如让三个智能体分别审查三个文件），Claude Code 使用了一个精巧的缓存优化策略：

**核心思路**：让所有子智能体的 API 请求前缀完全相同，只在末尾追加各自不同的指令。

\`\`\`
子智能体 1：[父级消息历史 + 系统提示 + 工具占位符] + "审查 file_a.ts"
子智能体 2：[父级消息历史 + 系统提示 + 工具占位符] + "审查 file_b.ts"
子智能体 3：[父级消息历史 + 系统提示 + 工具占位符] + "审查 file_c.ts"
                     ↑
              字节级别完全相同
              → 全部命中提示缓存
              → 节省大量 token 费用
\`\`\`

技术实现上，\`buildForkedMessages()\` 会构建包含"工具占位符结果"的消息列表，确保缓存键在字节级别匹配。

### 子智能体记忆的三个作用域

子智能体拥有独立的持久化记忆，分为三个层级：

| 作用域 | 存储位置 | 是否纳入版本控制 |
|--------|----------|---------------|
| \`user\` | \`~/.claude/agent-memory/<agentType>/\` | 否 |
| \`project\` | \`.claude/agent-memory/<agentType>/\` | 是 |
| \`local\` | \`.claude/agent-memory-local/<agentType>/\` | 否 |

这让专用子智能体（如代码审查智能体、测试智能体）能在多次对话间积累经验，而不必每次都"从零学习"。

---

## 七、Token 预算：给任务划定边界

对于长时间运行的任务，Claude Code 支持显式的 token 预算机制：

\`\`\`
用法示例：
"use 500k tokens for this refactor"
"+200k"
\`\`\`

当接近预算上限时，系统会发送提醒：

> "Stopped at 80% of token target (400K / 500K). Keep working — do not summarize."

注意最后这句 \`do not summarize\` ——这是有意设计的，防止模型在还未完成任务时就提前进行总结收尾。

---

## 八、整体架构总结

![Claude Code 上下文架构](https://img.wemd.app/1775539205526_nv7xed.png)

---

## 九、几点启示

**1. 多层次防御**：Claude Code 没有依赖单一机制，而是用"预防 → 监控 → 压缩 → 摘要"的多层策略处理上下文溢出。

**2. 缓存即节约**：提示缓存（Prompt Cache）是降低 API 成本的关键手段，Fork 子智能体的架构设计完全围绕最大化缓存命中率展开。

**3. 隔离不等于隔绝**：子智能体通过 AsyncLocalStorage 隔离执行上下文，但通过结构化的记忆系统（agent memory）实现跨会话的知识积累。

**4. 工具调用是上下文消耗的主要来源**：Session Memory 的触发条件同时考量 token 数量和工具调用次数，说明工具调用带来的上下文膨胀问题已经被专门建模。

---

> **延伸阅读**：如果你对提示缓存（Prompt Caching）或 AsyncLocalStorage 的工作原理感兴趣，可以分别参考 Anthropic 官方文档和 Node.js 官方 async_hooks 文档。

---

*本文分析基于泄漏的 Claude Code 源代码，部分实现细节可能随版本迭代发生变化。*
`;export{e as default};
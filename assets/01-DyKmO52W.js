var e=`---
title: Pi Coding Agent 的最小内核与双层主循环
date: 2026-09-03
category: ai-basics
summary: 梳理 Pi Coding Agent 的 monorepo 包结构、启动链、双层主循环、四个默认工具与极简系统提示词，并标注对应源码位置。
tags: [ai-agent, pi-source]
keywords: [最小内核, 双层主循环, TypeBox 校验, 工具结果双通道, 系统提示词]
draft: false
---

Pi Coding Agent 定位为极简终端编码工具，默认只向模型提供 read、bash、edit、write 四个工具，MCP、子代理、plan mode 与权限弹窗均不内置。缺少的能力由扩展系统补充，主循环则被压缩到可以完整通读的规模。以下沿 CLI 启动链进入内核，考察包边界、双层主循环、工具契约与结果通道，并说明这种最小化设计保留了什么、放弃了什么。

## 仓库结构与包边界

仓库采用 npm workspaces 组织，根 package.json 声明 \`packages/*\` 与 \`packages/session-backends/*\`，共十个包。各包职责如下：

| 包（目录） | npm 包名 | 职责 |
| --- | --- | --- |
| ai | \`@earendil-works/pi-ai\` | 统一多供应商 LLM API、TypeBox 工具声明与校验、模型目录 |
| agent | \`@earendil-works/pi-agent-core\` | 通用 agent 运行时：低层主循环、事件流、AgentTool 类型 |
| coding-agent | \`@earendil-works/pi-coding-agent\` | CLI、高层 AgentSession、JSONL 会话、四个默认工具、系统提示词 |
| tui | \`@earendil-works/pi-tui\` | 差分渲染的终端 UI 库 |
| protocol | \`@earendil-works/pi-protocol\` | 远程会话的 CBOR 协议 |
| client | \`@earendil-works/pi-client\` | 远程会话客户端，处理帧化 CBOR 字节 |
| server | \`@earendil-works/pi-server\` | experimental 服务端包 |
| session-backends/sqlite-node | \`@earendil-works/pi-session-backend-sqlite-node\` | SQLite 会话后端，独立旁路 |
| telemetry | \`@earendil-works/pi-telemetry\` | 供应商无关的遥测契约与 schema 工具 |
| evals | \`@earendil-works/pi-evals\` | 评测 |

其中 ai、agent、coding-agent 构成内核链：ai 负责多供应商 LLM 接口、TypeBox 工具声明与校验；agent 提供通用运行时、低层循环与 AgentTool 类型；coding-agent 承载 CLI、高层 AgentSession、JSONL 会话、四个默认工具与系统提示词。tui、telemetry、session-backends/sqlite-node 与 evals 位于内核之外，分别承担终端界面、观测、旁路会话后端与评测。

根 package.json 的 build 脚本按 tui→telemetry→ai→agent→sqlite-node→protocol→client→server→coding-agent 的顺序执行，该顺序反映了包之间的依赖关系。agent 包不导入 coding-agent 的任何代码，更换工具集或宿主（例如远程 RPC 服务端）时可以复用同一条低层循环。这里的“内核小”指边界清晰，而不只是代码行数少。

## 启动链与运行模式

\`\`\`text
pi "给 main.ts 加错误处理"
├─ cli.ts:1-13   设置环境、configureHttpDispatcher、调用 main（全文件 21 行）
└─ main.ts:561   parseArgs → 子命令短路 → resolveAppMode → runMigrations
   ├─ :675       createSessionManager（会话目录 ~/.pi/agent/sessions/<编码后 cwd>/）
   ├─ :731       createAgentSessionServices（SettingsManager、ModelRuntime、扩展、技能）
   ├─ :816       createAgentSessionFromServices → AgentSession
   ├─ :840       createAgentSessionRuntime（包装为可 /reload 的 runtime）
   └─ 按 appMode 分派：:929 runRpcMode | :931 InteractiveMode | :965 runPrintMode
\`\`\`

\`cli.ts\` 全文 21 行，负责设置进程标题、配置 HTTP dispatcher 并调用 main。\`main()\` 位于 main.ts:561，先解析参数并处理子命令短路，再根据 stdin/stdout 是否为 TTY 与参数确定 AppMode，随后执行迁移。会话管理器在 main.ts:675 创建，会话目录为 \`~/.pi/agent/sessions/<编码后 cwd>/\`；服务在 main.ts:731 初始化，包括 SettingsManager、ModelRuntime、扩展与技能；AgentSession 由 main.ts:816 的 createAgentSessionFromServices 创建，再由 main.ts:840 包装为可 \`/reload\` 的 runtime。

三种运行模式共享同一个 AgentSession。RPC 模式面向编辑器与 IDE，使用帧化 CBOR 远程会话；InteractiveMode 是全屏 TUI；print 模式执行一次性问答并返回退出码。会话、压缩与扩展逻辑只实现一份，差异集中在人机接口。

\`main()\` 的装配顺序并不意味着循环位于 main.ts。AgentSession 定义在 packages/coding-agent/src/core/agent-session.ts，约 3500 行，内部持有 sessionManager、settingsManager、modelRuntime、extensionRunner 以及低层 Agent 对象；高低两层对象分别对应下节的两层循环。

## 双层主循环

低层循环是 \`packages/agent/src/agent-loop.ts:156\` 的 runLoop，文件共 803 行，只处理消息、工具批次与事件，不理解会话概念：

\`\`\`ts
// packages/agent/src/agent-loop.ts:156（节选）
while (true) {                                    // 外层：follow-up 消息续跑
  let hasMoreToolCalls = true;
  while (hasMoreToolCalls || pendingMessages.length > 0) {   // 内层：工具批
    if (lastCompletedTurn) {
      await config.prepareNextTurn?.(lastCompletedTurn);     // 压缩钩子
    }
    const message = await streamAssistantResponse(...);      // :212
    if (message.stopReason === "length") {
      // 输出被截断，整批工具调用判失败
    }
    // 否则 executeToolCalls(:409)，结果 push 回 context
  }
  const followUpMessages = (await config.getFollowUpMessages?.()) || [];
  if (followUpMessages.length) { pendingMessages = followUpMessages; continue; }
  break;
}
\`\`\`

内层循环对应动作与观察：模型一次响应可以包含多个 toolCall，工具可串行或并行执行，结果消息写回上下文后再请求模型；只有 \`terminate\` 为真时才提前结束当前批次。外层循环处理 follow-up 消息，steer 或排队消息会使其继续。

工具调用的主干依次为 prepareToolCall（:607）、参数校验（validateToolArguments，:625）、beforeToolCall 守卫（:626）、executePreparedToolCall（:677）、finalizeExecutedToolCall（:720）、afterToolCall（:731）与 createToolResultMessage。工具不存在时，prepareToolCall 直接生成错误结果（:615-621）。每一站都可能插入钩子，但主干保持单一路径，没有审批等待的分支。

输出被截断（\`stopReason === "length"\`）时，整批工具调用判为失败。截断意味着 toolCall 序列尚未生成完整，执行该批次既浪费也可能产生语义错误的动作；整批失败并把错误回传模型，模型可以在完整输出窗口内重新生成。

高层循环位于 packages/coding-agent/src/core/agent-session.ts:1105。每次用户 prompt 后，AgentSession 进入后处理：

\`\`\`ts
await this.agent.prompt(messages);
while (await this._handlePostAgentRun()) { await this.agent.continue(); }
\`\`\`

后处理检查三件事：最后一条消息是否为可恢复错误、是否需要重试；上下文是否达到压缩条件；队列中是否还有待处理消息。任一条件成立就再次调用 \`agent.continue()\`。低层循环不处理会话、压缩与界面，高层 AgentSession 在每回合后作出决策；决策留给 coding-agent，执行留在 agent 包。

压缩钩子 prepareNextTurn 由低层循环在 :177 调用，高层通过 agent-session.ts:542 的 \`_compactBeforeNextAssistantResponse\` 接入，使上下文可以在下一轮开始前被改写。

## 工具契约与结果通道

默认工具集由 core/tools/index.ts:164 的 createCodingToolDefinitions 返回，恰好四项：

\`\`\`ts
// core/tools/index.ts:164-171
export function createCodingToolDefinitions(cwd: string, options?: ToolsOptions): ToolDef[] {
  return [ createReadToolDefinition(cwd, options?.read), createBashToolDefinition(cwd, options?.bash),
           createEditToolDefinition(cwd, options?.edit), createWriteToolDefinition(cwd, options?.write) ];
}
\`\`\`

每个参数都是一个 TypeBox schema，同时作为发送给模型的 function calling 声明和运行时校验依据。以 read 为例：

\`\`\`ts
// tools/read.ts:21-25
const readSchema = Type.Object({
  path: Type.String({ description: "Path to the file to read (relative or absolute)" }),
  offset: Type.Optional(Type.Number({ description: "Line number to start reading from (1-indexed)" })),
  limit: Type.Optional(Type.Number({ description: "Maximum number of lines to read" })),
});
\`\`\`

工具定义与执行通过 createXToolDefinition 分离，并由 wrapToolDefinition 包装为运行时 AgentTool；execute 抛错即视为工具失败。运行时校验在 prepareToolCall 中调用 validateToolArguments，其处理顺序为 clone、null 规范化、\`Value.Convert\` 强转与 validator.Check。抛出的错误被 catch 后转化为带有 \`isError: true\` 的立即结果返回模型，模型据此修改参数并重试。execute 只接收校验后（可能已强转）的参数，因此工具实现内部无需重复类型判断。

工具结果通过两个通道返回：

\`\`\`ts
// packages/agent/src/types.ts:362-371
export interface AgentToolResult<T> {
  content: (TextContent | ImageContent)[];   // 回给模型：文本或图片
  details: T;                                // 给 UI 与日志的结构化细节
  usage?: Usage;
  addedToolNames?: string[];
  terminate?: boolean;                       // 置真可提前结束整批
}
\`\`\`

content 经 createToolResultMessage 写入会话消息，再随 convertToLlm 进入模型；details 与消息一同保存，并通过 tool_execution_end 事件带出，供界面与日志消费。bash 的完整输出路径 \`fullOutputPath\` 与 read 的截断信息只存在于 details 一侧。分离这两类信息，使界面所需的完整内容不进入模型上下文：read 返回两千行文件时，content 只包含截断后的文本和续读提示，完整内容留给界面分页查看。

系统提示词同样保持最短。模板只包含身份、逐行生成的工具列表、按工具集生成的指南与当前工作目录；固定指南只有两条：回答简洁、操作文件时清晰展示路径。项目上下文（AGENTS.md、CLAUDE.md 等以 \`<project_context><project_instructions>\` 区块传入）、skills 与 \`--append-system-prompt\` 都以追加区块进入，不修改模板本身，因此模板长度可以保持稳定。这一设计把常驻指令保持在最低限度，将上下文容量留给真实对话与工具结果。

## 设计代价与适用边界

这种最小化设计使主循环没有审批等待分支、子代理调度状态机与 plan 模式状态；这些能力被转移到扩展、容器或外部宿主。低层循环因此保持单一直路，可以完整通读，但功能成本也随之转移：扩展作者需要自行实现权限门与子代理，宿主进程需要提供隔离与凭据边界，用户则需要组装并发现扩展。

需要区分的几处边界如下：

| 观察 | 原因 | 处理 |
| --- | --- | --- |
| 行号与讲义不一致 | 讲义对应 2026 年 9 月的检出快照，仓库持续变化 | 以符号名 grep 重新定位，方法比行号可靠 |
| 主循环不止一个文件 | 实际分为 agent 与 coding-agent 两层 | 记住边界：agent-loop.ts 管消息与工具批，agent-session.ts 管回合后决策 |
| 校验失败看起来像进程异常 | 设计如此，错误以 isError 工具结果回灌模型 | 排查时查看 isError 与 tool_execution_update/end 事件 |
| execute 收到的参数与模型原始参数不同 | Value.Convert 在 Check 前进行类型转换 | 以规范化后的参数为准，数字字符串可能已转为 number |
| sqlite-node 被当作会话主存储 | 主路径是 JSONL 追加树，sqlite 是旁路后端 | 会话存储以 JSONL 为准，sqlite 服务于独立搜索与统计 |

源码行号来自 2026 年 9 月的检出快照，引用前应以符号名重新定位。会话树、压缩与扩展系统在本章只给出钩子位置：JSONL 会话与 \`_checkCompaction\` 的完整机制属于后续会话与压缩部分，扩展系统则决定这些钩子上挂载什么。
`;export{e as default};
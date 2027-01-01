var e=`---
title: Pi Coding Agent's minimal kernel and two-level agent loop
date: 2026-09-03
category: ai-basics
summary: Examines the Pi Coding Agent monorepo: its package boundaries, startup chain, two-level loop, four default tools, result channels, and deliberately minimal system prompt.
tags: [ai-agent, pi-source]
keywords: [minimal kernel, two-level agent loop, TypeBox validation, dual tool result channels, system prompt]
draft: false
---

Pi Coding Agent is a minimal terminal coding tool. It exposes only four tools to the model by default, read, bash, edit, and write, and ships without built-in MCP, subagents, plan mode, or permission prompts. Missing capabilities are supplied through an extension system, while the main loop is kept small enough to read in one pass. The sections below follow the CLI startup chain into the kernel, covering package boundaries, the two-level loop, tool contracts, and result channels, and identify what this minimal design preserves and what it gives up.

## Repository structure and package boundaries

The repository uses npm workspaces. The root package.json declares \`packages/*\` and \`packages/session-backends/*\`, ten packages in total:

| Package (directory) | npm name | Responsibility |
| --- | --- | --- |
| ai | \`@earendil-works/pi-ai\` | One multi-provider LLM API, TypeBox tool declarations and validation, model catalogue |
| agent | \`@earendil-works/pi-agent-core\` | Generic agent runtime: low-level loop, event stream, AgentTool type |
| coding-agent | \`@earendil-works/pi-coding-agent\` | CLI, high-level AgentSession, JSONL sessions, four default tools, system prompt |
| tui | \`@earendil-works/pi-tui\` | Differential-rendering terminal UI library |
| protocol | \`@earendil-works/pi-protocol\` | CBOR protocol for remote sessions |
| client | \`@earendil-works/pi-client\` | Remote session client handling framed CBOR bytes |
| server | \`@earendil-works/pi-server\` | Experimental server package |
| session-backends/sqlite-node | \`@earendil-works/pi-session-backend-sqlite-node\` | SQLite session backend, an independent side path |
| telemetry | \`@earendil-works/pi-telemetry\` | Provider-agnostic telemetry contracts and schema helpers |
| evals | \`@earendil-works/pi-evals\` | Evaluation |

The kernel is a chain of three packages: ai owns the multi-provider LLM interface, TypeBox tool declarations, and validation; agent provides the generic runtime, low-level loop, and AgentTool type; coding-agent carries the CLI, high-level AgentSession, JSONL sessions, the four default tools, and the system prompt. The tui, telemetry, session-backends/sqlite-node, and evals packages sit outside that chain and handle terminal interface, observability, a side-path session backend, and evaluation respectively.

The root build script runs tui→telemetry→ai→agent→sqlite-node→protocol→client→server→coding-agent, and that order reflects the dependency graph. The agent package imports nothing from coding-agent, so a different tool set or host, such as a remote RPC server, can reuse the same low-level loop. A small kernel here means a clear boundary, not merely fewer lines.

## Startup chain and run modes

\`\`\`text
pi "add error handling to main.ts"
├─ cli.ts:1-13   set environment, configureHttpDispatcher, call main (21 lines total)
└─ main.ts:561   parseArgs → subcommand short-circuit → resolveAppMode → runMigrations
   ├─ :675       createSessionManager (session directory ~/.pi/agent/sessions/<encoded cwd>/)
   ├─ :731       createAgentSessionServices (SettingsManager, ModelRuntime, extensions, skills)
   ├─ :816       createAgentSessionFromServices → AgentSession
   ├─ :840       createAgentSessionRuntime (wrapped into a /reload-capable runtime)
   └─ dispatch by appMode: :929 runRpcMode | :931 InteractiveMode | :965 runPrintMode
\`\`\`

\`cli.ts\` is 21 lines long. It sets the process title, configures the HTTP dispatcher, and calls main. \`main()\` at main.ts:561 parses arguments and handles subcommand short-circuits, derives the AppMode from whether stdin and stdout are TTYs and from the arguments, then runs migrations. The session manager is created at main.ts:675, with session files under \`~/.pi/agent/sessions/<encoded cwd>/\`. Services at main.ts:731 initialize the SettingsManager, ModelRuntime, extensions, and skills. The AgentSession is created by createAgentSessionFromServices at main.ts:816 and wrapped into a \`/reload\`-capable runtime at main.ts:840.

All three run modes share one AgentSession. RPC mode serves editors and IDEs over framed CBOR remote sessions; InteractiveMode is the full-screen TUI; print mode answers one question and returns an exit code. Session, compaction, and extension logic exist once, and the modes differ only at the human interface.

Assembly in \`main()\` does not imply that the loop lives in main.ts. AgentSession is defined in packages/coding-agent/src/core/agent-session.ts and runs to roughly 3,500 lines. It holds a sessionManager, a settingsManager, a modelRuntime, an extensionRunner, and a low-level Agent object. The high-level and low-level objects correspond to the two loops described next.

## The two-level agent loop

The low-level loop is \`runLoop\` at \`packages/agent/src/agent-loop.ts:156\`, in an 803-line file. It handles messages, tool batches, and events, and knows nothing about sessions:

\`\`\`ts
// packages/agent/src/agent-loop.ts:156 (excerpt)
while (true) {                                    // outer: follow-up messages
  let hasMoreToolCalls = true;
  while (hasMoreToolCalls || pendingMessages.length > 0) {   // inner: tool batch
    if (lastCompletedTurn) {
      await config.prepareNextTurn?.(lastCompletedTurn);     // compaction hook
    }
    const message = await streamAssistantResponse(...);      // :212
    if (message.stopReason === "length") {
      // truncated output: fail the whole tool-call batch
    }
    // otherwise executeToolCalls(:409), push results into context
  }
  const followUpMessages = (await config.getFollowUpMessages?.()) || [];
  if (followUpMessages.length) { pendingMessages = followUpMessages; continue; }
  break;
}
\`\`\`

The inner loop is act-then-observe. One response can carry several tool calls, executed serially or in parallel, and their result messages return to the context before the model is asked again. Only \`terminate\` ends a batch early. The outer loop handles follow-up messages: queued steer or follow-up messages restart it.

The tool-call trunk runs through prepareToolCall (:607), validateToolArguments (:625), the beforeToolCall guard (:626), executePreparedToolCall (:677), finalizeExecutedToolCall (:720), afterToolCall (:731), and createToolResultMessage. If a tool does not exist, prepareToolCall produces an error result immediately (:615-621). Hooks may attach at several points, but the trunk stays a single path with no approval-wait branch.

When output is truncated (\`stopReason === "length"\`), every tool call in the batch fails. The toolCall sequence never finished generating, so executing the batch wastes work and may perform semantically wrong actions. Failing the batch and returning the error lets the model regenerate inside a full output window.

The high-level loop sits at packages/coding-agent/src/core/agent-session.ts:1105. After each user prompt, AgentSession runs a post-processing pass:

\`\`\`ts
await this.agent.prompt(messages);
while (await this._handlePostAgentRun()) { await this.agent.continue(); }
\`\`\`

Post-processing checks three conditions: whether the last message is a recoverable error that warrants a retry, whether the context meets the compaction condition, and whether queued messages remain. A true result leads to another \`agent.continue()\` call. The low-level loop does not handle sessions, compaction, or the interface; AgentSession makes the decision after each turn, so decisions stay in coding-agent and execution stays in the agent package.

The compaction hook prepareNextTurn is invoked by the low-level loop at :177, and AgentSession attaches to it through \`_compactBeforeNextAssistantResponse\` at agent-session.ts:542, allowing context to be rewritten before the next turn starts.

## Tool contracts and result channels

The default tool set is returned by createCodingToolDefinitions at core/tools/index.ts:164 and contains exactly four tools:

\`\`\`ts
// core/tools/index.ts:164-171
export function createCodingToolDefinitions(cwd: string, options?: ToolsOptions): ToolDef[] {
  return [ createReadToolDefinition(cwd, options?.read), createBashToolDefinition(cwd, options?.bash),
           createEditToolDefinition(cwd, options?.edit), createWriteToolDefinition(cwd, options?.write) ];
}
\`\`\`

Each tool's parameters are a TypeBox schema that serves as both the function-calling declaration shown to the model and the source for runtime validation. The read tool, for example:

\`\`\`ts
// tools/read.ts:21-25
const readSchema = Type.Object({
  path: Type.String({ description: "Path to the file to read (relative or absolute)" }),
  offset: Type.Optional(Type.Number({ description: "Line number to start reading from (1-indexed)" })),
  limit: Type.Optional(Type.Number({ description: "Maximum number of lines to read" })),
});
\`\`\`

Tool definition and execution are separate: createXToolDefinition supplies parameters, execute, renderCall, and renderResult, and wrapToolDefinition packages the result as a runtime AgentTool. A throw from execute marks the tool call as failed. Runtime validation in prepareToolCall calls validateToolArguments, which clones, normalizes nulls, coerces with \`Value.Convert\`, and runs validator.Check. A thrown error is caught and converted into an immediate result with \`isError: true\`, which returns to the model so it can correct the parameters and retry. execute receives only validated, possibly coerced parameters, so tool implementations need no type checks of their own.

Tools return results on two channels:

\`\`\`ts
// packages/agent/src/types.ts:362-371
export interface AgentToolResult<T> {
  content: (TextContent | ImageContent)[];   // back to the model: text or images
  details: T;                                // structured detail for UI and logs
  usage?: Usage;
  addedToolNames?: string[];
  terminate?: boolean;                       // true ends the batch early
}
\`\`\`

\`content\` is written into a session message by createToolResultMessage and then returned to the model through convertToLlm. \`details\` is stored with the same message and emitted through the tool_execution_end event for the UI and logs. Bash's full-output path \`fullOutputPath\` and read's truncation metadata exist only on the details side. Separating the two keeps interface data out of model context: when read returns a two-thousand-line file, content carries only truncated text and a continuation hint, while the full payload remains available for pagination in the interface.

The system prompt is equally short. The template holds an identity, a tool list generated one line per tool, rules generated from the available tool set, and the current working directory. Exactly two rules are fixed: be concise, and show file paths clearly when working with files. Project context (AGENTS.md, CLAUDE.md, and similar files supplied as \`<project_context><project_instructions>\` blocks), skills, and \`--append-system-prompt\` all arrive as appended blocks rather than modifications to the template, so the template length stays stable. The design keeps resident instructions to a minimum and leaves context capacity for actual dialogue and tool results.

## Design costs and boundaries

The minimal design leaves no approval-wait branch, no subagent scheduling state machine, and no plan-mode state in the main loop. Those capabilities move to extensions, containers, or an external host. The low-level loop keeps a single path that can be read whole, but the cost moves elsewhere: extension authors must implement permission gates and subagents, the host process must supply isolation and credential boundaries, and users must assemble and discover extensions.

Several boundaries are worth separating:

| Observation | Cause | Handling |
| --- | --- | --- |
| Line numbers disagree with the notes | The notes describe a September 2026 checkout; the repository changes continuously | Re-locate with grep by symbol name; methods are more durable than line numbers |
| The main loop appears to be one file | It has two layers, in agent and coding-agent | Remember the seam: agent-loop.ts owns messages and tool batches, agent-session.ts owns post-turn decisions |
| Validation failure looks like a process exception | Errors are by design returned as isError tool results | Inspect isError and the tool_execution_update/end events |
| execute receives parameters different from the model's raw input | Value.Convert coerces before Check | Treat the normalized parameters as authoritative; numeric strings may become numbers |
| sqlite-node is taken for the primary session store | The main path is a JSONL append-only tree; sqlite is a side-path backend | Use JSONL for session storage; sqlite serves independent search and statistics |

Line numbers refer to the September 2026 checkout and should be re-located by symbol before citation. The session tree, compaction, and extension system appear here only through their hook locations: the full mechanics of JSONL sessions and \`_checkCompaction\` belong to the session and compaction discussion, while the extension system determines what those hooks carry.
`;export{e as default};
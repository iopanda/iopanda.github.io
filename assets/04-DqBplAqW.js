var e=`---
title: Tracing, testing, and realtime interaction: application shapes of agent runtimes
date: 2026-09-03
category: ai-basics
summary: Why tracing and testing are operating prerequisites for agents, and how realtime, voice, and sandboxes reshape the runtime.
tags: [ai-agent, framework, openai-agents-sdk, tracing, testing, realtime, voice]
keywords: [run trace, composed-path testing, realtime event stream, voice pipeline, sandbox workspace]
draft: false
---

The diagnosability of a production complaint depends on the granularity of the run trace. If the logs record only three steps — message received, model called, text returned — then routing, tool selection, guardrail activation, and human approval are all invisible, and reproduction depends on the user retelling the episode. An agent run is not a closed call of the form \`answer = model(prompt)\`; it is a process containing handoffs, tool calls, guardrails, approvals, and session mutations. Without observability, shipping a product means losing the ability to diagnose it. This section examines how tracing, testing, realtime, voice, and sandboxes define the application shapes of the agent runtime.

## Granularity of the run trace

\`src/agents/tracing/\` exists as a separate subtree containing modules for spans, traces, processors, setup, provider, and logger. Only when a run is divided into an event chain that can be segmented, correlated, and processed do multi-agent, handoff, tool, and guardrail combinations become debuggable. Tracing is therefore not a development-time aid; it is production triage, the basis for explaining specialist collaboration, the means of localizing cost and latency, and the record replayed when a complaint arrives.

## Test paths and the examples directory

The documentation gives testing its own chapter, but the contents of the examples directory are more telling: input and output guardrails, LLM as a judge, routing, streaming guardrails, human-in-the-loop with tool approval and state serialization, sandbox memory and snapshot resume, and cross-session human intervention. These examples show that the maintainers do not treat an agent application as a one-off prototype; they assume tests for guardrail paths, multi-agent routing, session persistence, approval and resume, and sandbox lifecycle.

In the single-prompt era, testing meant asking a few questions and observing. The current task is testing a path: whether routing is correct, whether tool selection is correct, under what conditions a guardrail fires, and whether state is contaminated after an approval is rejected. The inventory of examples — research bot, financial research agent, handoff patterns, hosted MCP, memory backends, realtime web patterns, sandbox lifecycle, voice pipelines — also defines the prevailing shapes of agent products.

## Long connections and realtime agents

\`RealtimeAgent\` holds a definite position in the documentation and README. This means the agent no longer serves only request-response; it can run within a long connection, listening, reasoning, calling tools, and replying at the same time. Once in this form, problems that stay invisible in text agents emerge: how to chunk an event stream, which tool calls interrupt the voice experience, how tracing covers a connection lasting tens of minutes, and how a session should behave when the user speaks mid-turn. Treating realtime as a first-class concept amounts to acknowledging that the agent's host environment has changed; when the host changes, latency budgets, state machines, and retry logic must be recalculated.

A retrieval taking ten seconds is merely slower in text and a stretch of silence in voice; a retry that fires three requests in a row goes unnoticed in text and talks over the user in voice. The tool itself is unchanged; what changes is the tolerated duration.

## Voice pipelines and sandbox workspaces

\`VoicePipeline\` does more than microphone input and speaker output: it connects audio input, speech to text, the agent workflow, text to speech, and streaming output into one running process. Compared with a loosely coupled assembly of STT, then a chat system, then TTS, the differences are that voice interaction becomes part of runtime semantics, tool calls can occur mid-conversation, and tracing and sessions can cover the full voice experience. Whether to wait, ask, or start looking something up when a user pauses belongs to neither STT nor TTS; it belongs to the runtime.

Sandbox workspaces follow the same logic. The documentation states that modern agents perform best when they can operate on a real file system; sandbox agents provide a persistent workspace for searching documents, editing files, running commands, producing artifacts, and continuing from sandbox state. This changes the definition of an application: it is not only a conversation but a workspace that produces files, commands, side effects, and intermediate state, which is why this form is especially natural for developer tools and workbench agents.

Tracing makes the system visible, testing verifies composed paths, realtime places the agent inside a connection, voice moves interaction beyond the keyboard, and sandboxes land actions on files and commands. These are not five unrelated features but one runtime seen against five hosts.

## Suitable scenarios and common misconceptions

| Framework | Closer application shape | Positioning |
|---|---|---|
| LangGraph | complex stateful flows and long-running systems | more of a multi-surface product runtime |
| PydanticAI | a typed Python service with complexity added on demand | more a ready-made multi-terminal primitive layer |
| CrewAI | business organization and process systems | more a product runtime than an organization model |

Several signals usually indicate a good fit: building a multi-surface assistant where web, CLI, and voice share one agent core; building a code or file workbench agent; needing specialist routing, sessions, approvals, and tracing at the same time; preferring not to assemble sandboxes, MCP, hosted tools, and voice pipelines; building a product rather than a backend flowchart.

Several assumptions should be cleared away first. Realtime and voice are not presentation layers — they feed back into session, event stream, tool usage, and tracing design. The examples directory is not marketing; in projects of this kind it reflects the maintainers' capability assumptions. Having tracing is not the same as being operable; the objects to watch, test, and alert on still need definition. Testing only normal paths carries the highest risk, because multi-agent, approval, session, and sandbox systems fail on composed paths. Multi-surface is not merely front-end work; it changes the requirements of the entire agent runtime.

As product surfaces multiply, tracing, testing, and realtime move from bonus to prerequisite. This is not feature accumulation for its own sake but an admission that an agent is no longer a function in the backend. Whether to configure all of it at once depends on whether the product will genuinely reach a second entry point.
`;export{e as default};
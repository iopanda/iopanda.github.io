var e=`---
title: Durable execution for agents: checkpoints, interrupts and human review
date: 2026-09-03
category: ai-basics
summary: How LangGraph handles durable execution, checkpoint-based recovery, human review nodes and runtime memory, with a framework comparison and applicable scenarios.
tags: [ai-agent, framework, langgraph, checkpoint, human-in-the-loop]
keywords: [durable execution, checkpoint, interrupt, human review, runtime memory]
draft: false
---

A demo agent has one concern: whether it runs. Production raises four runtime questions: where execution resumes after a mid-run failure, where a high-risk action stops for a human, how state persists across sessions without cross-contamination, and how an incident is replayed and attributed.

None of these is solved by editing the prompt. LangGraph lists durable execution, human-in-the-loop, memory, debugging and production deployment among its core capabilities, and \`state.py\` imports \`Checkpoint\`, \`BaseCache\`, \`BaseStore\` and the \`INTERRUPT\` constant directly, indicating that checkpointing, caching, storage and interruption belong to one runtime layer. Its default assumption is that an agent is not a single call but a long-lived process with failure boundaries that requires governance.

## Recovery semantics of durable execution

The documentation defines durable execution as resuming from an exact position after a failure. This is heavier than automatic retry and contains at least two layers.

One is position: continuing after the last completed step rather than starting over. The other is consistency: after recovery the system must know which state is trustworthy, which steps must be re-run, and which side effects already occurred. An agent step mixes model reasoning, tool calls, external I/O, human approval and output generation; these replay very differently, and re-running all of them is expensive.

Without this capability, a mid-run failure leaves two options: re-run the whole task, wasting cost and time and possibly repeating side effects; or write custom recovery scripts in business code that eventually become unmaintainable. LangGraph's value lies in treating recovery as a runtime responsibility rather than a side job for business scripts.

## Checkpoints as state contracts

The direct dependency of \`state.py\` on checkpoint types shows that checkpointing is part of the execution contract, not an optional plugin. A checkpoint serves three roles: the resume point after failure, the audit point that records the system state at a moment, and the debug point that explains why a branch was taken.

The harder questions are which state must be stored, what is replayable, which side effects need idempotency protection, and how a human decision enters recovery semantics. This is a system-boundary problem, not a storage problem. Complete storage does not imply correct recovery, and correct recovery does not imply an auditable history.

## Human review as a control-flow node

LangGraph places human-in-the-loop among its reasons to use the framework, and that placement is an argument: human intervention is a formal control-flow node, not a patch around the business layer.

On a graph this follows naturally. A risk-check node decides whether escalation is required; if so, an edge leads to a human-review node, the decision is written back to shared state, and execution continues. Compared with wrapping the business layer in a high-risk stop, this satisfies three requirements simultaneously: the trace shows where review occurred, the checkpoint preserves state before and after, and the audit record answers who approved what at which node. LangGraph realizes the pause through its interrupt mechanism and resumes on external input.

High-risk actions require review not because model capability is insufficient, but because risk is high, responsibility is heavy, decisions are irreversible, and an accountable party must exist.

## Memory layers and graph-level observability

Memory in a complex system has at least three layers: short-term working memory holds intermediate state within a task; long-term user memory holds preferences and history across sessions; system runtime memory includes checkpoints, traces, human review outcomes and tool-call records. Many teams equate memory with vector search. LangGraph groups memory with persistence as one engineering capability, acknowledging that the difficulty lies not in retrieval but in placing memory within control flow and recovery semantics.

Observability follows the same logic. Ordinary logs record what was printed at a moment and which function threw; graph-level tracing explains why the system arrived here, where else it could have gone, which state field drove the branch, and what changed across an interrupt.

| Framework | Human intervention | Recovery | Runtime focus |
|---|---|---|---|
| LangGraph | interrupt; review is a graph node | checkpoint and durable execution | state graph and recovery |
| OpenAI Agents SDK | built-in human-in-the-loop primitives | sessions and sandboxes; explicit graph recovery is not the focus | integrated modern agent primitives |
| CrewAI | Flow and human feedback mechanisms | flow persistence and resume | business process and role collaboration |
| PydanticAI | capability, graph and durable execution combined | through graph and durable backends | typed contracts and gradual adoption |

## Applicable scenarios and selection criteria

Approval workflows are the clearest case: draft, review, revision and publication, with human and state handoffs at every step. Long-running tasks follow: research, crawling, summarization, verification and delivery, where mid-run failure is normal. High-risk operations include database writes, exports, external sends and deletions, . Branching tasks include re-querying on thin material, degradation after tool failure and rerouting after human rejection. Governance-heavy systems require trace, audit, replay and accountable ownership.

What these share is that value depends increasingly on process control rather than on a final answer that merely looks correct. A read-only knowledge agent has a genuinely lower need for checkpoints and interrupts, since the cost of failure is usually one more question. Once complex retrieval branches, long session state, tool retries and human escalation paths are added, it enters the same regime. Whether a state graph is warranted depends less on whether the system is called a Q&A agent today than on whether it will become a process system.

## Key points

- Durable execution covers both resume position and state consistency; it is not automatic retry.
- A checkpoint is a resume point, an audit point and a debug point, and belongs to system-boundary design.
- Human review should enter the control flow as a graph node, realized through interrupt and resume.
- Memory governance matters more in placing memory in control flow and recovery than in retrieval alone.
- The value of checkpoints and interrupts rises with failure cost, side-effect risk and governance requirements.
`;export{e as default};
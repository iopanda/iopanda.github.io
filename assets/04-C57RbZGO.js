var e=`---
title: Human feedback, checkpointing and resumability in CrewAI flows
date: 2026-09-03
category: ai-basics
summary: Integrating human feedback, events, state persistence and resumption into CrewAI flow definitions, with their runtime semantics and audit value.
tags: [ai-agent, framework, crewai, human-feedback, checkpoint, persistence]
keywords: [human in the loop, approval gate, checkpoint, state persistence, flow resumability]
draft: false
---

An expense claim enters the system at ten in the morning. At three, the requester asks for progress, and the system cannot say whether it is waiting for finance, already complete, or has failed after three retries. Operations searches the logs and finds a single entry, "waiting for human input", with no record of who was asked, when the request was sent, or what was decided.

Most agent tutorials concentrate on answer quality, tool success rates and multi-agent collaboration. In production business processes, the more common failure is a broken chain: an approval request never reaches a person, an external system responds late, one step succeeds and the next fails, a flow is suspended overnight and must continue the following day, or a task must cross people, time and process boundaries. Rerunning the entire flow is usually not an acceptable answer and can even cause duplicate operations.

## Human feedback as a flow node

The module documentation of \`flow/human_feedback.py\` states that it supports the \`@human_feedback\` decorator and belongs to human-in-the-loop workflows.

This placement matters: human feedback is not a conditional branch attached outside the framework but part of the Flow definition itself. The system acknowledges at design time that certain steps require human judgment. Compared with an approval dialog shown after the run, being part of the definition enables several concrete capabilities: the flow diagram can show the node; persistence knows the flow is waiting for a person; the event system records both request and response; and recovery can continue after the human feedback rather than restarting.

## A replaceable provider for human input

\`async_feedback/providers.py\` explains that the default provider collects feedback for \`@human_feedback\` and user input for \`Flow.ask()\`.

This abstraction lifts how a person enters the flow out of business code into a replaceable layer. It may be a local console approval today and later a web approval panel, Slack or WeCom approval, an operations console, or a result written back by an external task system, without changes to business code. From an architectural viewpoint, this settles the position of the person: a human is a participant in the process, not a special form of user input. Under this view, the provider becomes part of the system boundary rather than a temporary \`input()\` call.

## Events and audit traces

The source exposes event names such as \`HumanFeedbackRequestedEvent\` and \`HumanFeedbackReceivedEvent\`.

With these events, human-in-the-loop no longer means only that a flow is blocked: requests are auditable, responses are traceable, an operations system can identify the current blockage, and recovery can determine which human reply to use. Human feedback in CrewAI is therefore a flow node with inputs, outputs and an audit record. After an incident, the system can answer who intervened, when, what they saw and what they approved, rather than retaining only the conclusion that someone reviewed it later.

Concurrency adds another benefit. When three requests in one batch wait for approval, events carry their individual context, allowing operations to prioritize work instead of inferring the order one entry at a time.

## The persisted object is the flow's working scene

The existence of the \`flow/persistence/\` directory shows that persistence is a core capability. Business state generally includes the current step, completed tasks, the step waiting for a person, intermediate artifacts to retain, and results already submitted to downstream systems. If this information exists only in process memory, a service restart or an overnight gap removes resumability, and business automation degrades from "apparently intelligent" to "unsuitable for production".

The test files reflect the same attitude: \`test_checkpoint.py\`, \`test_flow_persistence.py\`, \`test_flow_resumability_regression.py\` and \`test_flow_human_input_integration.py\`. The framework verifies not only whether a flow can execute but whether it can recover reasonably after stopping midway.

One detail is easily missed: the persisted object is the flow's working scene rather than a chat log. A transcript records what was said; the working scene records which step has been committed and which must not be replayed.

## Resumption versus retry

Retry handles transient errors, while resumability handles continuing a long flow from a breakpoint; the two have different goals and different complexity. In approval-heavy, operations-heavy and release-heavy processes, the latter carries greater value.

A course assistant already involves grade-query approvals, human review of high-risk answers, and long retrieval and generation flows. Typical business automation states the need more sharply: a sales email requires manager approval before sending, a contract summary requires legal confirmation, a report requires a manager's signature, and multi-step data jobs wait for callbacks from several systems. Human feedback and persistence together form the bridge from an agent framework to a business automation platform.

| Framework | How human feedback enters | Meaning of recovery |
|---|---|---|
| CrewAI | decorator + provider + event + flow persistence | business process recovery |
| LangGraph | interrupt + command + checkpointer | state graph recovery |
| OpenAI Agents SDK | human-in-the-loop runtime primitive | approval within unified primitives |

CrewAI's human feedback and recovery sit closer to business steps, while LangGraph's sit closer to control-flow steps.

Common misunderstandings cluster in a few areas: human feedback is not a confirmation dialog, and the real problems are flow semantics, persistence and recovery; the presence of persistence does not make recovery automatic, because poor state boundaries can resume into the wrong semantics; retry cannot replace resumability; if human input is not evented, audit and accountability break; and an approval flow is a runtime and architecture problem before it is a UI problem.

## Key points

- Human feedback should exist as a node in the Flow definition to gain visibility, persistence, event records and recovery.
- The provider abstraction turns the way people enter the flow into a replaceable system boundary.
- Persistence stores the working scene, including step progress, waiting state and committed results.
- Retry handles transient errors and resumability handles long-flow breakpoints; neither substitutes for the other.
`;export{e as default};
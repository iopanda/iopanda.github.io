var e=`---
title: Course teaching assistant architecture on the OpenAI Agents SDK
date: 2026-09-03
category: ai-basics
summary: A course teaching assistant case study covering triage, specialist delegation, session isolation, three guardrail layers, and approval recovery.
tags: [ai-agent, framework, openai-agents-sdk, architecture]
keywords: [triage agent, specialist delegation, session isolation, tool guardrails, approval recovery]
draft: false
---

The same course assistant yields a different first architecture diagram depending on the framework a team treats as its default language. A team working from LangGraph starts with states, nodes, and checkpoints. A team working from the OpenAI Agents SDK starts by asking how many entry points exist, who routes between them, which specialist owns which class of question, how sessions are isolated, how tools and approvals attach, and which events a trace must expose. Neither order is superior. The difference lies in the unit of expression each framework supplies by default: a control-flow graph or a product runtime structure.

Within this framework the assistant is treated as a product first and a recoverable flow second. It serves at least three audiences: students asking about coursework, students asking about rules and grades, and teachers reviewing the class. Those audiences imply three entry points, and once entry points multiply, the first boundary to fail is usually the session rather than the model, as when one student's grade enters another student's coursework context. Entry points and boundaries therefore precede the choice of who answers; without defined boundaries, more specialists produce a less governable system.

## Entry points and session boundaries

Entry points define the system's external contract. The student surface must separate coursework questions from policy questions; the teacher workbench must expose summaries and management actions; a future voice surface will change interaction rhythm and event-stream behaviour. Each entry point carries a different strength of identity verification, data-visibility scope, and audit requirement. These constraints should be written as boundary conditions before specialists are divided.

Session boundaries express those constraints at runtime. Ordinary coursework can carry context forward; grade lookup involves privacy and permissions and must not share a conversation. Uniform sessions per user eventually force the most sensitive data and the most casual questions into one history.

## Triage and three specialists

The first version is plain: one triage agent classifies and routes, and three specialists handle coursework, policy, and grade lookup.

| Agent | Responsibility | Usual collaboration |
|---|---|---|
| Triage Agent | classify the question and decide routing | handoff or manager |
| Course Q&A Specialist | explain lecture material, answer content questions | handoff or as-tool |
| Policy Specialist | course rules, grading policy, assignment procedures | as-tool more often |
| Grade Lookup Specialist | grade and privacy-sensitive lookups | handoff more often |

The split follows knowledge domains and permission boundaries. Coursework and policy explanation belong to separate domains, and merging them into one prompt blurs both. Grade lookup has its own permissions and guardrails and should not share a channel with ordinary questions. Keeping triage outside preserves a single entry point and a consistent voice, and once entry points and data scope are fixed, each specialist receives a limited and testable responsibility.

## Choosing handoff or agent-as-tool

Coursework Q&A works either way, depending on ownership of the turn. If triage must retain a consistent tone and share one outer guardrail, coursework Q&A fits agent-as-tool; if a question needs noticeably different instructions, a handoff is appropriate. The policy specialist more often fits agent-as-tool: it explains rules and does not need to own the turn. Grade lookup more often fits handoff, because its permission boundary and approval logic are specific and the turn may require strong identity verification.

A wrong choice raises no error; it produces persistent awkwardness on one class of question, usually surfacing weeks after launch as complaints. Architecture review should record delegation mode explicitly.

## Session isolation and three guardrail layers

The most underestimated boundary in a course assistant is the session. Three separate sessions are advisable: ordinary coursework, policy consultation, and grade lookup. Coursework context can continue naturally; grade data is private and must not mix with ordinary questions; and after a specialist handoff, session policy directly changes the data boundary. Here a session is a product governance boundary rather than a conversation-memory feature.

Guardrails need at least three layers. The input layer decides whether a request is ghostwriting, a permission overreach, or an attempt to extract someone else's grade, and blocks or escalates high-risk requests. The tool layer matters most for grade lookup: verify identity, student number, and permission before the call, and check afterward whether someone else's information was returned. It governs whether the model may request the action and whether the result may flow back, a different mechanism from keyword filtering. The output layer checks whether the final answer oversteps or reveals something that should not be stated directly, and decides whether to substitute a refusal template or an escalation result. Together they determine whether the system is a product that can ship or a demo that merely answers.

## Approval and traceability

A course assistant has few write operations, but exporting grades, sending review outlines, editing student records, and accessing more sensitive data should require approval. Approval is runtime semantics rather than a UI attachment: the current run pauses, the decision must be captured in the trace, and the run should continue from the interruption rather than replay from the beginning.

Tracing must cover concrete events: how triage classified the question, whether the path used handoff or agent-as-tool, which tools and MCP servers were called, which guardrails fired, whether an approval occurred, which specialist produced the result, and whether any question was wrongly mixed across a session boundary. Only then does tracing explain the system; otherwise it is a more detailed log.

## Fit and common misuses

The assistant fits this framework because it naturally needs triage and specialists, session isolation, and guardrails, often needs approval, and may later grow three entry points: voice, web, and a teacher workbench. It is a multi-entry, multi-specialist, multi-boundary product runtime more than a single state machine.

Common misuses cluster in a few places: handoff for every agent when many specialists are better as tools; uniform sessions per user when sensitive questions need finer isolation; grade lookup treated as another tool when it is a permission and approval problem; a unified outer experience abandoned once specialists exist; and tracing treated as logging rather than the combined trail of routing, guardrails, tool usage, and approval.
`;export{e as default};
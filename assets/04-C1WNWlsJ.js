var e=`---
title: Realtime Interaction, Examples, Evaluations, and Multi-Agent Forms
date: 2026-09-03
category: ai-basics
summary: The examples directory shows how PydanticAI brings realtime voice, agent delegation, evaluations, and human-in-the-loop interaction into a typed runtime.
tags: [ai-agent, framework, pydantic-ai, realtime, evals, examples, multi-agent]
keywords: [realtime voice, agent delegation, evals, human-in-the-loop, AG-UI]
draft: false
---

To judge where a framework is heading, its examples directory often reveals more actual investment than its README. The README states a vision; the examples show what the team has worked to demonstrate. PydanticAI's examples cover light applications such as weather, chat, and bank support; tool-augmented applications such as data analysis and SQL generation; multi-agent delegation in a medical setting; realtime and multimodal cases such as realtime voice, WebRTC, and camera; evaluations and dataset generation; and interaction forms such as AG-UI, tool approval, and human-in-the-loop.

In some projects the examples are quickstart variants that demonstrate that the software runs. Here they resemble a product map, showing that the system still holds when features are added for the second or tenth time. The same test applies to a course assistant: the range of forms it can reach depends on which contracts the first version settles.

## Engineering constraints of realtime interaction

A common assumption holds that typed frameworks belong to the backend while realtime and voice belong to the product runtime, with little overlap. The actual relationship is the reverse: realtime interaction raises the requirements on engineering discipline. On a live channel, dependencies must still be declared explicitly, tools must still be constrained, output must still be consumable, and event streams, usage, cancellation, and tracing depend more heavily on engineering infrastructure. A voice session drifts from its topic more easily than a text session and is easier to forget to stop; after the user leaves, the session object may remain active. In voice, an interruption means the current generation must stop immediately, or the two audio streams overlap. Requirements that can be handled loosely in text must be explicit in realtime.

## The delegation ladder

The multi-agent documentation sorts complexity into single-agent workflows, agent delegation, programmatic handoff, graph-based control flow, and deep agents, and the examples show delegation patterns such as \`medical_agent_delegation.py\`. The stratification conveys a design orientation: multi-agent is not the default starting point; delegation is the step after single-agent engineering has stabilised; and the framework cares more about a clean upgrade path than about the number of roles supported initially. In delegation, the superior retains control and assigns a concrete task to the subordinate. Handoff transfers that segment of control entirely to another agent, which decides the subsequent path. The two have different responsibility boundaries, and mixing them creates problems.

The ladder also brings an engineering benefit: each level builds on interfaces that have stabilised, so a problem allows retreat to a single agent with several tools without rewriting the whole system, and each level keeps responsibility traceable rather than leaving multiple roles calling each other with no identifiable source of a decision.

## Evaluations and human-in-the-loop

The evaluation examples cover dataset generation, custom evaluators, unit tests, and model comparison. Once an agent exists as an engineering component, evaluation and testing enter the main development path. Dataset generation is especially important: without a reproducible input set, evaluation rests on subjective judgement, and subjective judgement cannot enter continuous integration. If output is defined by a schema, an evaluation can assert against the schema; if a run exposes an event stream, an evaluation can assert which tools were called and how many steps were taken. The difficulty lies in running evaluation continuously: with a fixed dataset and versioned evaluators, regression tests can catch problems.

The examples also include tool approval, shared state, predictive state updates, human-in-the-loop, and agentic generative UI. Shared state is particularly useful for a course assistant: when a student asks a question, the teacher workspace can see the same context without requiring the student to repeat it. These examples bring front-end and back-end collaboration, the formal entry of humans into the run loop, and the presentation of shared state in the interaction layer into one design. The typed route is therefore not a conservative retreat; it attempts to bring application forms within a disciplined scope as well.

## Different starting points and evolution order

| Dimension | PydanticAI | OpenAI Agents SDK |
|---|---|---|
| Starting point | typed engineering contracts | runtime primitives |
| Expansion | from stable components toward richer forms | from rich primitives toward multi-form products |
| Natural posture | make the system solid, then add forms | support the forms, then unify the runtime |

The two frameworks' surface capabilities are converging, with realtime, voice, multi-agent delegation, tools, evaluations, and tracing all covered, but their starting points differ, and so does their overall orientation. A framework that performs structured extraction elegantly yet cannot support realtime interaction, multi-agent delegation, human approval, evaluation feedback, and shared UI state is closer to a narrow tool. The breadth of the examples shows that typing is not a limit; it is a way to keep more complex forms under engineering constraints.

A course assistant can evolve in the following order: typed output, dependencies, and tools to make course Q&A and grade lookup solid; capabilities, \`UsageLimits\`, and event streams to bring budgets and observability up to standard; delegation to separate a policy-explanation or review role; graph or durable execution when approval flows and recovery requirements grow; and finally voice, web, and a teacher workspace. Each step should have a specific trigger signal, such as retrieval rounds beginning to run out of control, approvals needing an audit trail, or sessions lasting across days. Complexity enters in stages rather than all at once; if a system reaches its full complexity on day one, this rhythm would slow it down, and a graph framework would be more appropriate.
`;export{e as default};
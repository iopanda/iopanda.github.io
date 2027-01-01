var e=`---
title: A complexity-coordinate comparison of AutoGen, LangGraph, CrewAI, OpenAI Agents SDK, and PydanticAI
date: 2026-09-03
category: ai-basics
summary: Four coordinates — collaboration, runtime, organisation, and engineering contracts — locate AutoGen within the multi-agent framework ecosystem.
tags: [ai-agent, framework, autogen, architecture]
keywords: [multi-agent frameworks, state graphs, handoffs, typed contracts, framework selection]
draft: false
---

Discussions of AutoGen tend to settle at one of two extremes: a change in maintenance status means the framework has lost its value, or a past position at the frontier means it remains the default choice. Both judgements skip a necessary step: returning the framework to the broader framework ecosystem and identifying the kind of complexity it was designed to address.

AutoGen's distinctive contribution is not a particular API. It moved multi-agent systems from conceptual experiments into an engineering discussion, turning roles, collaborative dialogue, review agents, user proxies, event-driven runtimes, and distributed deployment into runnable design vocabulary.

## Five first languages

Placed side by side, the five frameworks differ first in what each treats as its primary vocabulary.

| Dimension | AutoGen | LangGraph | CrewAI | OpenAI Agents SDK | PydanticAI |
|---|---|---|---|---|---|
| First language | roles, messages, events | state, nodes, edges, checkpoints | role / task / crew / flow | handoff / sessions / guardrails / tracing | output_type / deps_type / capabilities |
| Closest analogue | a collaboration system | a graph runtime | a business process framework | a product runtime framework | an engineering framework |
| Question the team must settle first | who communicates with whom | how the system moves and recovers | how work is organised | who takes over which segment | outputs, dependencies, capabilities, budget |
| Main risk | control flow implicit in dialogue | high modelling cost | process expression constrains flexibility | ease does not replace a complex state graph | heavy abstraction, limited collaborative semantics |

The table is less a memory aid than a reminder that every framework forces a particular question to the front. LangGraph begins with control flow; state, nodes, edges, and checkpoints are the vocabulary for making a process explicit, resuming it, and auditing it. AutoGen begins with collaboration, so the first question is how roles cooperate. Where the central tension is collaborative structure and message division, AutoGen is effective; where it is control flow and recovery, LangGraph is more direct.

CrewAI and AutoGen both use roles, but the concepts differ. In AutoGen a role is a conversation participant, and collaboration is expressed through messages. In CrewAI a role resembles a post inside an organisation, and collaboration runs through role, task, crew, and flow. The first leans toward collaborative paradigms and runtime design; the second toward production business processes.

The OpenAI Agents SDK does not start from multi-role conversation. Its design is organised around runtime primitives such as handoff, agent-as-tool, sessions, guardrails, and tracing. Compared with AutoGen's open-ended dialogue, it emphasises an explicit assignment of which segment each agent takes over, making the control relationship clearer.

PydanticAI centres on output_type, deps_type, capabilities, UsageLimits, and cancellation, with a gradual upgrade path to graph or durable execution. It asks first whether an agent can be maintained like a system component; AutoGen asks first how several roles collaborate. One expands outward, the other contracts inward.

## Four complexity coordinates

Compressing these differences into four coordinates makes selection more concrete.

Collaboration complexity covers role count, message round trips, and the degree of mutual review. Runtime complexity covers distributed deployment, long-running tasks, recovery, and cross-process delivery. Organisational complexity asks whether the system mirrors real posts, approval chains, and permission tiers. Engineering-contract complexity concerns type constraints, output validation, dependency injection, budgets, and cancellation.

The method is direct: score the four, identify the highest, and ask which framework treats it as the primary problem. The coordinates are not a scoring rubric; they convert a vague argument into several refutable judgements. When all four are low, a single agent with a few tool calls is sufficient, and a multi-agent framework only enlarges the maintenance surface. When collaboration ranks highest, AutoGen or CrewAI expresses the design more smoothly. When runtime and recovery rank highest, LangGraph fits more closely. When organisational division ranks highest, CrewAI's post modelling is closer to the business semantics. When contracts and maintainability rank highest, PydanticAI's design order is more appropriate.

## Learning value and legacy status

AutoGen remains an important specimen for understanding multi-agent collaboration. It exposes several original questions of the field: why collaboration amplifies both capability and governance difficulty, and what roles, messages, subscriptions, and termination each solve. Reading its routing and subscription implementation often explains event-driven multi-agent systems better than a stack of surveys. Subsequent frameworks have genuinely absorbed these lessons.

It is also a legacy reality. Existing projects still run, migration questions are real, and maintenance status does not erase its engineering inheritance. Yet it is no longer a natural first choice for greenfield work: the official maintenance status has changed, successor frameworks offer more specialised answers, and fewer teams now treat free-form multi-role collaboration as their first implementation route.

## Conditions for retaining AutoGen

AutoGen remains reasonable when the existing system runs reliably, the team knows its collaboration model, or migration costs exceed the short-term benefit. It also remains reasonable for research, teaching, or experimentation rather than a long-lived platform spine, and for studying a historical multi-agent paradigm rather than betting on a future route.

Conversely, a new product, strict state recovery, strict typed contracts, less appetite for governance and runtime glue, or a requirement for an officially supported long-term roadmap usually argues against choosing it first.

This judgement concerns complexity fit rather than framework quality. AutoGen completed the core mission of its phase: making a new paradigm visible. Once a paradigm becomes visible, an ecosystem grows more specialised tools around it. Placing AutoGen where it is important but not automatically chosen avoids both deification and the opposite error of denying its value because maintenance status changed. The habit worth guarding against is substituting a framework's popularity for an honest assessment of one's own complexity; that substitution is the most common cause of migrations and rewrites.

`;export{e as default};
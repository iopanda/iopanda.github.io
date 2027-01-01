var e=`---
title: AutoGen conversation layer and event substrate
date: 2026-09-03
category: ai-basics
summary: A two-layer account of AutoGen, where conversation is the surface and a typed publish-subscribe event protocol is the substrate.
tags: [ai-agent, framework, autogen, multi-agent]
keywords: [multi-agent collaboration, event-driven, publish-subscribe, RoutedAgent, message protocol]
draft: false
---

When a multi-role demo first runs, four agents exchange turns and the log reads like a well-organised meeting: a researcher supplies material, a writer drafts, a reviewer raises objections, a user proxy confirms completion. The demo looks convincing. In production the team is stuck on a different question: nobody can explain why the task ended at round six.

That question is where AutoGen begins. It does not first ask how one agent can call more tools; it asks whether a complex task can be split among collaborating roles that complete it through conversation and message flow. The paper title states the ambition plainly — *Enabling Next-Gen LLM Applications via Multi-Agent Conversation* — and the design documentation adds that the programming model is publish-subscribe.

## Conversation layer and event layer

At the upper layer, AutoGen looks like roles sending one another messages. Names such as \`AssistantAgent\`, \`GroupChat\` and \`UserProxy\` are easy to grasp, so easily that many readers conclude it is simply an agent library with better conversational manners.

One level down, the picture changes. Each agent subscribes to the event types it cares about, binds a set of event handlers, and publishes new events when processing finishes. Events are described in CloudEvents form, and the direction of a message is determined by subscription relationships and routing rules rather than by tacit agreement between roles.

The gap between surface appearance and mechanism is therefore wide:

| Surface appearance | Underlying mechanism |
|---|---|
| Agents converse with one another | Message and event routing |
| A role receives a task | An event type is consumed by a specific handler |
| An agent passes a result onward | A new event is delivered to other subscribers |
| A team completes a task | An event stream drives several handlers |

This resolves a common misreading: AutoGen's multi-agent capability is not a matter of instantiating more model calls; it reinterprets the entire agent system as event-driven. Conversation is the projection of that event stream easiest for humans to follow.

## RoutedAgent and the message protocol

The source file is named \`autogen_core/_routed_agent.py\`, not \`chat_agent.py\` or \`llm_agent.py\`. Naming is often more candid than documentation: the core duty of an agent is to receive, process and forward messages correctly, not to speak freely.

The requirements of \`@message_handler\` support this reading. A handler must be an async method whose signature contains \`self\`, \`message\` and \`ctx\`; both the message and the return value require type annotations; a single message class can be routed further with \`match\`; and under strict mode a type mismatch is reported at registration time.

Together these constraints assert three things: messages are a protocol, not improvised strings; role behaviour responds to a class of message, not unbounded chat; routing conditions are explicit code rules, not prompt interpretation. Encoding types, routing and handler semantics in a decorator differs in engineering seriousness from a demo that concatenates system prompts and lets models talk.

## Gains and costs of the collaboration abstraction

AutoGen became popular for sound reasons. Tasks with clear role division are natural to express; checking whether mutual review by multiple agents improves quality takes a few lines of code that produce an observable collaboration trace; and the vocabulary of expert agent, user agent, review agent, tool agent and delegation between agents was largely popularised along this line of work.

A more modest reason contributes. State graphs and workflow frameworks are cold on first contact: nodes, edges and conditional branches demand that a reader accept the model before seeing it work. Conversation differs: once roles speak, collaboration becomes visible. That liveliness is the educational value and the reason its surface is so easily mistaken for the architecture.

The costs appear at the same location. Control flow recedes into conversation: the logic deciding whether to continue or stop lives in role conventions and prompts and cannot be recovered by reading the code. Cost is difficult to bound: every role carries its own system prompt, the same context is copied repeatedly, and rounds of mutual review multiply token consumption. Ownership blurs: which role authorised the final action is hard to identify. Recovery is harder still: when a task is interrupted, conversation history contains no clean system state that can be sliced and replayed.

This explains why many teams stepped back from multi-agent group chat toward explicit graphs, workflows or typed runtimes. The multi-agent idea was not wrong; the point is that once implicit collaboration enters production, the governance bill arrives.

## Where four frameworks place their collaboration

| Framework | How collaboration happens | Design orientation |
|---|---|---|
| AutoGen | Conversation plus event propagation | Roles reach a result through messages |
| CrewAI | Role teams plus tasks and process | Business process with productised collaboration semantics |
| OpenAI Agents SDK | Handoff and agent-as-tool | Controlled collaboration resembling delegation |
| LangGraph | State graph nodes and edges | State transitions rather than conversational propagation |

All four can make several roles work together. The difference lies in where each stores complexity: CrewAI in the business process, OpenAI Agents SDK in runtime primitives and transfer of ownership, LangGraph in state and edges, AutoGen in the message flow between roles.

The most valuable use of AutoGen is not as a production platform but as a microscope: it made the original problems of multi-agent collaboration clearly visible — how roles are divided, how messages are defined, who terminates, how failure is recovered. It did not answer all of them well, but it framed them precisely.

## Key points

- AutoGen's surface is conversation; its substrate is a typed event protocol with routing rules.
- RoutedAgent and the message handler decorator turn message types and routing conditions into explicit contracts.
- The collaboration abstraction buys expressiveness at the cost of implicit control flow, amplification of cost, blurred ownership and difficult recovery.
- Before splitting a task among roles, define who may emit the termination message and who may refuse it.
`;export{e as default};
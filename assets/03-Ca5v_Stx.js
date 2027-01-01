var e=`---
title: AgentChat, RoutedAgent, and the message protocol in AutoGen
date: 2026-09-03
category: ai-basics
summary: How AutoGen separates the AgentChat conversational layer from the Core event-routing layer, and how handler signatures and topic subscriptions define the collaboration protocol.
tags: [ai-agent, framework, autogen, agentchat, routedagent, message-protocol]
keywords: [AgentChat, RoutedAgent, message handler, publish-subscribe, message routing, message protocol]
draft: false
---

AutoGen's runtime is best approached through a single file name: \`autogen_core/_routed_agent.py\`. That choice places the framework's center of gravity in message routing; conversation is an organizing layer over an event stream. The division is a precondition for judging extensibility, observability, and recovery behavior.

## Division of responsibility between the two layers

AutoGen exposes two collaboration models. AgentChat is the upper, session-oriented API: \`AssistantAgent\`, \`GroupChat\`, and \`UserProxy\` organize several agents through dialogue and messages, which suits rapid expression of who interacts with whom. The Core runtime is the lower layer; it governs how messages are routed, subscribed, and dispatched, and how state is retained. Conversation is not a primitive of the system but one arrangement of an event stream. Treating AgentChat as AutoGen itself, and group chat as the underlying mechanism, sends every later judgment about extensibility, observability, and recovery off course.

The split also has a practical consequence for teams: it sharpens the upgrade boundary. Interface changes in AgentChat usually affect top-level orchestration, while the Core's routing and message contracts remain comparatively stable. A team that bypasses Core and encodes business rules in conversation templates turns each upper-layer upgrade into a small migration.

## RoutedAgent and the handler contract

The name \`RoutedAgent\` states its role directly: an agent that registers handlers by message type. The runtime receives an event and dispatches it to a specific handler on a specific agent. Event-driven design therefore describes the implementation rather than a slogan. Nothing underneath assumes that several roles share one process or one conversation, which is why the same model runs in a single process and extends to distributed deployment.

Handler constraints form an explicit contract. A handler must be an async method with the signature \`self, message, ctx\`; both the message type and the return type require annotations. \`@message_handler\` may also accept a \`match\` argument, a predicate that receives the message and context and returns a boolean, enabling secondary routing among handlers for the same message type. \`strict\` validation rejects signatures that do not conform at registration time. Multi-agent systems are difficult to debug largely because who handled what, and when, must be reconstructed from logs. Signature checking fixes part of that convention at registration, at the cost of some friction for script-style code and with a payoff in long-term maintenance.

| Framework | Main abstraction | One-line position |
|---|---|---|
| AutoGen | publish-subscribe routed messages | organize multi-agent work on an event bus |
| OpenAI Agents SDK | triage, specialist, handoff | manage delegation and ownership with runtime primitives |
| CrewAI | role, task, flow | express collaboration as business organization |

## Topics define the collaboration topology

The primitive for organizing collaboration is the topic, not a direct reply between roles. A message is published to the message bus, subscribers receive it by topic, and the event router dispatches it to a concrete agent. The subscriptions thus express the system's collaboration topology.

Subscriptions are declared through \`default_subscription\` or an explicit topic. That detail decides whether one event wakes several agents, whether an agent receives context it should never have seen, and whether adding a role means adding a subscription or editing a call chain. Defining collaboration on topics gives the system a chance to stay loosely coupled; hiding it in a chain where A calls B and B calls C returns the coupling to the code and takes observability with it. Once subscriptions are scattered as hard-coded call chains, finding the handler for a message requires reading the whole repository.

## Control-flow risks behind the low barrier

AgentChat's appeal is its low barrier. Group chat, user proxies, expert agents, and handoff messages sit close to intuition; a few lines of code display collaboration in action, which suits experiments and teaching.

The risk originates in the same quality. When collaboration appears as chat, control flow decays into conversational habit. Who speaks first, who speaks next, who may end the round, and which message means escalation end up scattered across prompts and code. During incident analysis a team may find that the diagram cannot be derived reliably from the implementation.

Handoff messages are easy to misuse. A handoff appears to pass control to the next role, but it is a transfer of ownership: who takes over, which context travels with the handoff, and whether the original role remains in the chain all belong to the design. Without those answers, messages multiply while responsibility thins, and eventually no one can identify the owner of an answer.

The sound approach is to treat AutoGen as a runtime rather than a chatbot orchestrator. Roles, boundaries, message types, and the conditions that require a stop or a human escalation should be explicit conventions. AgentChat can carry the readable collaboration diagram on top, provided that Core routing, types, and subscriptions support it underneath.

## Key points

- Conversation is an orchestration layer over an event stream; the Core routing and message contracts are the stable skeleton.
- Handler annotations and the \`match\` predicate fix handling conventions at registration.
- Topic subscriptions define the collaboration topology and determine participants and context boundaries.
- AgentChat lowers the entry barrier but also lets control flow and ownership degrade into conversational habit.
`;export{e as default};
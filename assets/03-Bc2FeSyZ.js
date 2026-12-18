var e=`---
title: Tools, Capabilities, Usage Limits, and Cancellation Semantics
date: 2026-09-03
category: ai-basics
summary: Tools, toolsets, and capabilities form three layers of abstraction; usage limits, run context, and cancellation tokens make long-running agents bounded and stoppable.
tags: [ai-agent, framework, pydantic-ai, tools, usage-limits]
keywords: [toolsets, capabilities, usage limits, cancellation tokens, run context]
draft: false
---

A tool loop can consume a large number of billed requests: the model queries a retriever, reads the result, decides it is insufficient, and queries again with nothing in between to intervene. PydanticAI addresses precisely this layer — how capabilities compose, how budgets constrain, and how a run stops. \`docs/tools.md\` divides tool implementation into decorators, tool arguments, toolsets, and combined toolsets, while \`_run_context.py\` and \`_cancel.py\` treat usage limits, validation context, tracers, and cancellation tokens as runtime members. The framework must answer not only whether an agent returns the correct structure, but also how the system stays under control during a long execution.

## Tools as runtime contracts

The opening of \`docs/tools.md\` states that function tools let the model perform actions or obtain additional information to help generate a response, and that this approach is more controllable and more reliable than placing all context in instructions. Three consequences follow: tools extend capability so the model can do what it otherwise could not; tools add determinism, since one lookup is more reliable than one improvised answer; and tools move part of the logic from the model back into code.

A grade-weight query illustrates the point. Such a question should not be estimated by the model; it should call a deterministic tool. The model decides what to look up, and the tool guarantees correctness. Once the division of labour is explicit, a deviation can be traced to the side that must change. Under this framing, a tool is not merely a plugin the model invokes; it is the mechanism by which the system acquires an engineering boundary. Making a function run is one concern, and knowing where its boundary lies is another.

## Three layers of capability abstraction

| Abstraction | Problem addressed | Corresponding form |
|---|---|---|
| tool | a single callable capability | a function or operation |
| toolset | a bundle of related tools | a tool domain |
| capability | tools, hooks, instructions, and settings combined | a reusable behaviour module |

The three layers match different levels of granularity. Sometimes one tool is enough; sometimes a related group must be authorised and restricted together; sometimes an entire cluster of behaviour, constraints, and context handling is needed. Above the three layers sits a more fundamental judgement. \`docs/tools.md\` devotes a section to "Function tools vs. RAG", and its position is that retrieval augmentation is one concrete implementation of tool augmentation rather than a special capability outside tools; the general abstraction is tools, not vector search. For architects, the more appropriate questions, in order, are whether a retrieval tool can solve the problem, whether it should exist as a toolset, and whether a larger capability should wrap it. Knowledge augmentation thereby returns to general system abstraction instead of remaining a special case.

## Usage limits

\`UsageLimits\` covers \`cost_limit\`, \`request_limit\`, \`total_tokens_limit\`, and \`tool_calls_limit\`. Its value appears on four fronts: it prevents a tool loop from continuing, stops multi-model delegation from consuming without bound, gives real-time products a runtime budget, and provides an engineering brake for high-risk long-running flows. A usage limit is not an invoice display; it is part of the runtime constraint system. A system without a budget may keep turning in a tool loop, and every turn incurs cost.

Budgets should not be uniform. Ordinary question answering can use a normal allowance, high-risk queries a smaller one, and paths involving grades and permissions a tighter one, so routine requests are not penalised while the most expensive paths remain constrained.

## Cancellation and run context

\`_cancel.py\` describes \`CancellationToken\` as a thread-safe handle that can cancel one or more agent runs, with a single token attachable to multiple concurrent runs for unified cancellation. This is more complete than a timeout exception. Real systems stop for many reasons: user cancellation, upstream request timeout, rejected approval, exhausted budget, or a sub-agent that no longer needs to run. When cancellation is not treated as a first-class concept, common outcomes include half-stopped runs, tools that keep consuming in the background, a stream that closes while the run continues, and child agents unaware that the parent has been cancelled.

\`RunContext\` is more than a dependency container. It carries \`usage_limits\`, \`usage\`, \`messages\`, \`validation_context\`, \`tracer\`, retry counts, \`run_step\`, and tool-call metadata. The run context is a panel that defines runtime facts in one place: tools, capabilities, output validators, and delegated agents may all need to see the budget, the trace, the history, the current step, and the retry count.

## Comparison with the OpenAI Agents SDK

The OpenAI Agents SDK also provides tools, sessions, handoffs, guardrails, and tracing. PydanticAI differs in emphasising types and context constraints across those capabilities, engineering boundaries such as \`UsageLimits\` and cancellation, and capability composition rather than the ergonomics of a single primitive. The former is closer to a complete set of primitives; the latter is closer to an engineering system in which types govern the primitives.

Several misunderstandings recur: treating a tool as function registration and ignoring its role as a runtime contract; treating \`UsageLimits\` as billing telemetry and ignoring its behaviour-boundary role; treating cancellation as unimportant because a timeout will do, and ignoring that cancellation is system semantics in multi-tool, multi-agent, and long-running tasks; treating a capability as a feature flag and ignoring that it can rewrite several runtime layers; and assuming a typed framework needs no runtime discipline, when that route actually pulls runtime discipline into the type and context system. Type safety addresses structure and interfaces; behaviour boundaries require separate management. Writing the system correctly and being able to stop it are problems of different kinds. Only when capabilities, budgets, and cancellation are part of the runtime are tools genuinely embedded in the system rather than attached beside the prompt.
`;export{e as default};
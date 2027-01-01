var e=`---
title: Layered SGLang architecture for a course-assistant agent
date: 2026-09-04
category: ai-basics
summary: How structured output, tool calls and multi-turn state turn serving into a controlled-generation runtime problem, and where SGLang's layers justify their cost.
tags: [framework, inference, serving, sglang]
keywords: [structured output, tool calling, cache-aware routing, conversation storage, agent workflows]
draft: false
---

A course-assistant service typically starts as a single-turn question answerer: a student submits a problem and the system returns an explanation. As assignment season arrives, the same service is asked to produce answer cards with fixed fields, including source citations, rubric points and follow-up actions, while querying course material, assignment rules, calendars and the grading service. Its behaviour by then has outgrown the description of a simple question-answering interface.

Considered as generation constraints, the service must satisfy output structure, tool calls, citation parsing, multi-turn state and workflow control within a single generation. SGLang's role in such a system is therefore the runtime that carries these constraints, and its value is not a matter of API cost. If the application layer assembles constraints entirely from prompts, parsers and retries, control over system behaviour degrades as fields and branches multiply.

## From question answering to controlled generation

When evaluating a serving stack, the decisive question is not requests per second but whether the output is structured. A service that requires fixed fields such as citation, rubric and action items, calls tools against course material and the grading service, separates reasoning and tool calls from generated text, and depends on multi-turn state and routing policy is already running a controlled-generation workload rather than plain chat completion.

These requirements share one property: each constrains the generation process itself. A constraint present only in the prompt remains a suggestion that must be validated after the fact. Validation fails, a retry follows, and a failed retry degrades to a path whose behaviour may differ from the primary one. A prototype can tolerate this arrangement, but as field counts and branching grow, one rule may be spread across several components, making the layer that actually enforces it difficult to identify during an incident.

## Five layers of responsibility

The deployment can be divided into five layers with distinct duties. The inference layer is the SGLang runtime. The protocol layer is an OpenAI-compatible API, so upstream applications do not change how they call the service. The control layer contains the tool parser, the reasoning parser and conversation storage, moving parsing rules and session state out of business code. The routing layer consists of workers and a router that split traffic by prefix cache and load, which is cache-aware routing. Observability uses Prometheus and Grafana to collect and display metrics.

The control layer is the most frequent source of design error. Some teams keep it inside the business service on the grounds that only that team understands the parsing rules. Once those rules appear simultaneously in the gateway, the evaluation scripts and the production agent framework, a single differing field can consume a large amount of debugging time. The primary gain from placing the layer in the runtime is a single implementation; fewer lines of code are a secondary effect.

Routing is commonly underestimated. With several workers serving one model, the worker that already holds the conversation prefix determines first-token latency and overall response time. Multi-turn conversations revisit the same prefix, so the routing policy affects end-to-end latency from the outset and does not wait for traffic growth to become relevant.

Observability determines whether the system remains operable. The characteristic failures of structured output are missing fields, parse failures and tool calls that loop without progress. These rarely cause an outage and are visible mainly through metrics. Putting failure rate, parse latency and prefix cache hit rate on one dashboard gives troubleshooting a reliable starting point.

## Division of labour with vLLM

The choice against vLLM first is less a judgement of its capability than a mismatch of first problem. vLLM produced an earlier and more complete answer for high-throughput LLM serving, whereas this workload must answer whether structured generation is stable, whether the boundaries of multi-turn state and tools are formally defined, and whether workflow control enters the runtime. Throughput remains necessary, but it is a comparative criterion rather than the deciding one. If the application layer needs extra retries and regular-expression patches to obtain valid output, both latency and maintainability suffer.

## When the layering is unnecessary

The layering is not required for every assistant service. A service that handles single-turn questions, returns unstructured output, calls no external services and stores no context is served well by a lightweight chat completion endpoint. Adding a router, a gateway and parsers then creates maintenance burden, and the business side must explain why a conversation store exists at all. The distinguishing factor is the layer that owns the complexity: when it lies inside generation, it belongs in the runtime; when it lies in product logic, it stays in the application layer and only inference is delegated to the engine.

Before deployment, the requirements can be reduced to a fit card: whether JSON output is required, whether tools are called, whether sessions are stored, whether reasoning is parsed, and whether cache-aware routing is needed. After checking each item, one sentence settles the question: the dominant complexity is throughput or controlled agent serving. In the latter case, every SGLang layer maps to a concrete requirement; in the former, those layers amount to additional maintenance cost.

## Key points

- Structured output, tool calls and multi-turn state move the first serving problem from throughput to controlled generation.
- A control layer centralises parsing rules and session state, preventing behaviour drift from scattered implementations.
- Cache-aware routing directly affects first-token latency and end-to-end response time in multi-turn conversations.
- Constraints inside the generation process belong in the runtime; complexity inside product logic belongs in the application layer.
`;export{e as default};
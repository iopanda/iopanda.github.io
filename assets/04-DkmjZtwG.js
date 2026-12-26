var e=`---
title: Explicit routing and tool-aware retrieval in Haystack
date: 2026-09-03
category: ai-basics
summary: Explains how Haystack expresses dynamic flows through ConditionalRouter and explicit loops, and models tool-aware retrieval dispatch as graph conditions.
tags: [framework, rag, retrieval, haystack, routing, agentic-pipeline, tools]
keywords: [Haystack, conditional routing, tool-aware retrieval, agentic pipeline, context sourcing]
draft: false
---

"Should this query search the course material or the student handbook?" Many teams answer that in their first implementation by writing the judgement into a prompt: if the question concerns grades, follow the rules; if it concerns a concept, look up the material. The rules may start as two, then grow to more than ten lines of conditionals, and the model still makes irregular errors. The problem is that the branches were never modelled as testable objects.

Haystack is built on pipelines while supporting loops, branches, and conditional logic; its README also mentions agent workflows. \`ConditionalRouter\` implements conditional routing as a formal component, bringing branch decisions into the graph.

## Dynamism and predictability

Agentic is often understood as letting the model choose its execution path, with the chain no longer predictable. Haystack takes a different path: the skeleton remains a pipeline, some nodes make dynamic judgements, but loops, branches, and routes must be declared explicitly. The properties it preserves include traceability, debuggability, replaceability, and evaluability. Dynamism comes from the graph rather than the prompt. The difference appears under failure: a graph makes it possible to point at the specific node whose judgement was wrong, while a pure prompt implementation offers only inference from the output. The presence of loops shows that the framework supports iteration: retrieve again when recall is insufficient, or fall back and retry when a generated result fails a check. Iteration counts are defined explicitly, so they can be stress-tested, bounded, and alarmed when a budget is exceeded.

## Anatomy of a routing node

A \`ConditionalRouter\` route is defined by condition, output, output_name, and output_type. Conditions and outputs are written in Jinja2; the node selects an output channel based on the incoming kwargs; and passthrough sends complex objects unchanged to a later path. Dynamic decision-making therefore becomes a routing node, whereas a judgement sentence in a prompt offers no comparable guarantee. The reason for a chosen path and the basis for the path not taken are inspectable, the condition can be tested on its own, and the downstream side of a route can connect to a completely different retrieval chain without changing anything upstream. Because conditions are written as templates, they can be unit-tested, reviewed, and version-compared. Judgement rules hard-coded in a system prompt lack both a diff and a rollback point.

## Explicit routing and branch sprawl

Real RAG systems soon face several kinds of judgement: whether a query is an FAQ or a policy question, whether to use BM25 or embeddings, whether a thin recall set calls for a broader search, and whether an external tool is needed. Without explicit routes, these judgements disperse across prompts, if/else blocks, and helper functions. Months later, the decision path a request traversed is difficult to reconstruct, and the side effects of a new rule are hard to assess. Componentizing routing can restrain that sprawl.

The number of combinations also grows quickly: three question classes, two retrieval strategies, and an optional rewrite already yield twelve paths. Implementing twelve paths with if/else increases maintenance risk; expressing them as a graph means one router and three chains, where expansion adds an edge.

## Boundaries of tool-aware retrieval

Haystack provides pipelines as well as agents and workflows. In a complex system, a retrieval chain may include a document retriever, a web search, a database lookup, a skill or tool call, and memory retrieval. Retrieval now extends beyond top-k from a vector store, and the focus shifts to selecting suitable context sources for the current answer. The number of tools is not the key issue; routing and boundaries are: which queries search documents, which search a database, which are rewritten before retrieval, and which go to a human or another toolchain.

Consider a question about whether a course has prerequisites. The answer may reside in the course description, the study plan, or a field in the academic affairs system, and the three sources require three ways of retrieval. A single prompt cannot cover that dispatch reliably; an explicit route turns the choice into a checkable condition.

## Flow branching and query dispatch

| Dimension | Haystack | LlamaIndex |
|---|---|---|
| Where dynamic decisions live | the graph of pipelines, components and routes | the query object family |
| Closer to | process-level routing | query-level routing |
| Best for | multi-chain retrieval systems | knowledge systems with many query objects |

Both approaches are routing. Haystack is closer to process-level branching, and LlamaIndex to dispatch among query objects. That difference becomes apparent when testing "different questions take different chains". Before choosing a framework, the task must be classified: selecting knowledge objects for different queries, or selecting downstream chains for different flows.

A course teaching assistant is a typical case: FAQ questions use the retrieval chain, course concepts use the content chain, regulations use the policy chain, and grade or privacy requests enter approval or a human path. Four paths can be expressed with a ConditionalRouter, without introducing a full agent framework on day one. If one path's misjudgement rate is clearly higher, only its condition needs changing and the other three remain untouched.

A common omission is testing generation without testing routing. Once a route misjudges, the downstream chain continues to work on the wrong context, and the output may still sound confident. Routing conditions therefore need a set of test cases comparable to those for retrieval quality.
`;export{e as default};
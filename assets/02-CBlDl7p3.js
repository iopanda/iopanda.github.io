var e=`---
title: Traces as a diagnostic entry point: OpenTelemetry and span-level responsibility boundaries
date: 2026-09-04
category: ai-basics
summary: How Phoenix organises traces on OpenTelemetry and OpenInference, and what span granularity and the diagnostic interface must provide.
tags: [framework, evaluation, observability, phoenix, otel, traces]
keywords: [distributed tracing, span granularity, OpenTelemetry, OpenInference, root cause analysis]
draft: false
---

A log that records only a prompt and a response cannot decompose a failed request into inspectable steps. Which passages retrieval returned, at which step the agent began repeating a tool call, and which hop rewrote the tool arguments are all absent from a text log ordered by time. Phoenix places traces at the centre of its design and defines them as open data built on OpenTelemetry and OpenInference, which turns a trace from an attached record into the primary entry point for diagnosis and evaluation.

## From recording to an answerable diagnosis

Most tracing defaults to collecting first and reading later. Phoenix organises traces around four concrete questions: why retrieval failed to return a usable passage; which agent step departed from the expected path; where in the prompt, tool call or response the error started; and whether the fault sits in the model, retrieval, orchestration or post-processing.

None of these accepts "the overall result was poor" as an answer. Each requires a conclusion pinned to one specific call, so diagnosis rather than archiving is the primary purpose of a trace. Archiving asks only that the data still exists; diagnosis asks that the data can support a judgement. The two make very different demands on field completeness, nesting depth and context coverage.

## What open semantics buy

Phoenix is built on OpenTelemetry and exposes instrumentation paths for many frameworks through OpenInference. The consequences go beyond a compliance statement. Span names, attributes and parent-child relations follow a public contract instead of one vendor's release policy; LangChain or a custom orchestrator lands in the same trace structure; and no private wrapper has to be accepted before a team can observe its own system.

For an architect, choosing a diagnostic tool is also choosing whether to accept an open standard. Private formats are quick to adopt but confine data to a single interface. Open semantics cost the effort of naming attributes properly and return instrumentation that can be consumed in several places.

## Spans as responsibility boundaries

The value of span-level detail is often read as "logs, but finer". Detail is a by-product, not the purpose. An agent system is a sequence of stages: every agent step, tool call, retrieval and LLM call can be the source of a fault. Spans separate those stages so that a failure can be located at a specific stage, interaction or path.

Logs run linearly in time and answer what happened when; spans nest by call structure and answer who called whom and what came back at which layer. During an incident the second narrows the search space immediately, while the first supplies only hints.

Granularity is a design decision in its own right. A coarse cut leaves one LLM call per trace and turns the whole agent back into a black box; a fine cut drags token-level loops into the graph and destroys readability. A workable rule is to cut along actions that can fail independently: one retrieval, one tool call, one model turn each become a span, and the remaining detail moves into attributes. The test is whether a single segment can be re-run in isolation when something breaks.

## Capabilities of the diagnostic interface

Phoenix emphasises that traces be visible, analysable and replayable, and each property maps to a mode of work. Visible means the call tree of one request is laid out so hierarchy and latency can be read directly. Analysable means traces can be filtered, compared and sampled as a collection. Replayable means the inputs of a real request can be executed again to confirm that a change actually fixed the problem; without replay, the effect of a fix is only tested by the next production failure.

That perspective suits comparing prompt, retrieval and model paths, observing a complex agent chain, and supplying the sample base for later evaluation sampling and root cause analysis. In Phoenix, diagnosis and evaluation are upstream and downstream of one pipeline rather than two separate systems.

## Key points

- A trace exists for diagnosis; archiving is a prerequisite, not the goal.
- OpenTelemetry and OpenInference provide consistent span semantics and attribute conventions across frameworks.
- Spans draw responsibility boundaries by call structure, with granularity set by whether a step can fail independently and be re-run alone.
- Visibility, analysis and replay together determine whether the interface can support a conclusion.
`;export{e as default};
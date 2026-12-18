var e=`---
title: Online serving architecture for a course teaching assistant
date: 2026-09-04
category: ai-basics
summary: How a course teaching assistant moves from local inference to online serving, and why throughput, latency and context reuse become the core design constraints.
tags: [framework, inference, serving, vllm]
keywords: [online inference serving, structured outputs, multi-LoRA adapters, OpenAI-compatible API, continuous batching]
draft: false
---

Once a course teaching assistant model has been trained and tuned locally, its answers may already be good enough in isolation. As soon as it must serve hundreds of students at the same time, the central problem shifts from answer quality to request throughput, latency and context reuse. The gap between single-machine inference and an online service becomes most visible under concurrency.

The assistant's role changes accordingly: it stops being an offline helper and becomes a question-answering and tool-calling API for students. The relevant question is no longer whether a single answer can be generated, but whether the system can sustain throughput, keep tail latency under control and reuse long repeated prefixes when a peak arrives.

## From local inference to online serving

A teaching assistant enters the serving stage when several conditions appear together: rising concurrent question volume; long system prompts and course-rule preambles that repeat across requests; a shared OpenAI-compatible interface for the frontend and the agent; output that must follow a fixed structure such as citations, grading or task breakdown; and a separate adapter for each course or semester.

Each condition is manageable on its own; together they create a characteristic serving problem. How requests are queued, how context is reused, how multiple adapters coexist and how peaks are absorbed depend on runtime scheduling rather than on the model's semantics.

## Layer responsibilities

Dividing the design into layers clarifies the responsibilities. The model layer holds one or more instruction-tuned assistant models and produces the answer. The service layer exposes vLLM's OpenAI-compatible API, through which the frontend, the agent and evaluation scripts connect without bespoke adapters. The output layer constrains citation format and answer structure through structured outputs, so downstream systems can consume results directly instead of parsing them with regular expressions. The operations layer connects \`/metrics\` to monitoring for time to first token (TTFT), throughput and tail latency. An optional layer runs multiple LoRA adapters over one base model for different courses or faculties, which is substantially cheaper than deploying a separate model per course.

The output layer is the one most frequently skipped in design review. Without a fixed structure, the frontend receives free text and must extract citations and infer grades. Structured outputs move that work into generation, at the cost of defining a schema.

Tool calling is closely related to the output layer. When a student asks when an assignment is due, the reliable answer comes from calling the course system rather than from the model's memory. Whether that call belongs in the service layer, how it coexists with structured outputs and how timeouts are handled should all appear in the architecture diagram. These are interface questions, not model questions.

## Absorbing peak traffic

Course traffic is not uniform. During registration, in the two hours before a deadline and on the night before an exam, the load curve rises sharply and then falls back. This shape imposes concrete requirements: avoid idle GPUs during troughs, and avoid queues that drive students away during peaks.

Absorbing peaks generally relies on fitting more active requests onto the same GPU, which is what continuous batching and paged attention address. Scaling out the cluster also works, but it reacts more slowly and costs more.

## The boundary with llama.cpp

llama.cpp is designed for local, offline model execution with portability as a priority, and it performs well in that setting. The teaching assistant's central concerns are online concurrency, multi-request scheduling, a unified API surface and peak absorption around registration and midterms; all of these sit on the serving side. Choosing the wrong tool rarely produces an immediate error. It more often appears as weeks spent adding concurrency and queueing to a local runtime before the team realizes it is reimplementing a serving engine.

## A requirements checklist

Before implementation, six items should be settled: model choice, average concurrency, average context length, whether tool calling is required, whether structured outputs are required and whether multiple course adapters are required. Most teams reach the same conclusion after filling them in: the primary complexity is serving rather than local inference.

The converse also holds. If the first five items are close to zero, with one model and a handful of occasional users, the serving layer is unnecessary overhead and the lightest viable runtime is the better choice.

## Key points

- Under concurrency, throughput, tail latency and context reuse matter more than the quality of an isolated answer.
- The model, service, output, operations and optional LoRA layers have distinct responsibilities; the output and tool-calling layers are the most easily overlooked in review.
- Peak absorption depends on continuous batching and paged attention, with cluster scaling as a slower, costlier alternative.
- Whether to introduce a serving engine should follow from concurrency, context length and interface requirements, not from a default preference for heavier infrastructure.
`;export{e as default};
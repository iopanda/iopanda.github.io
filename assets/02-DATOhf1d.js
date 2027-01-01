var e=`---
title: Model repositories, backends, batching and ensemble pipelines
date: 2026-09-04
category: ai-basics
summary: In Triton a model is a versioned repository directory executed by a pluggable backend, with batching and ensemble pipelines defined explicitly in configuration.
tags: [framework, inference, serving, triton, repository, batching, ensemble]
keywords: [model repository, model versioning, inference backend, dynamic batching, sequence batching, ensemble model]
draft: false
---

Teams deploying Triton for the first time often search the startup options for a way to point at a model path and find none. The platform instead requires a model repository. In Triton's model, the unit of inference is a set of model artifacts governed inside a repository rather than a weights file loaded by a process; model layout, backend, batching policy and pipeline topology are all explicit and represented in directories and configuration.

## Model repository and versioned artifacts

Triton serves from one or more model repositories. Each model occupies a directory under the repository, and the directory name is the model name. Version information lives in version subdirectories, whose names are the version numbers; weights and model configuration reside within each version directory. A repository may be on local storage or on supported cloud object storage.

These conventions promote a model from a weights file to a versioned, addressable artifact. The layout determines model names, versions and configuration locations, several versions can coexist in one repository, and both clients and the platform can select a version on request. Bring-up, retirement and canary rollouts therefore happen first at the repository layer and only then as loading state inside a process. The layout also acts as an interface: once another system reads models through it, any change propagates to dependants, so it cannot be refactored as freely as application code.

## Pluggable execution backends

Triton groups execution engines such as TensorRT, PyTorch, ONNX Runtime, OpenVINO and Python under the term backend. The shared name implies the platform does not assume a single runtime: under one request protocol, different models may run on different backends without the caller noticing.

The split also defines responsibilities. The platform owns request reception, protocol conversion, batching, version routing and metrics; each backend owns operator execution, memory management and hardware-specific optimisation. A stable interface between the layers lets new engines be added without changing the request protocol. Performance analysis should respect the same boundary: when one model underperforms, backend choice, input shape and batching configuration all need inspection, and attributing everything to the scheduler hides the real bottleneck.

## Batching at the scheduling layer

The batcher documentation distinguishes several mechanisms: dynamic batching for stateless models, sequence batching for stateful models, and iterative sequences for inflight or continuous batching.

This split moves batching out of model code and into the scheduler. Requests arrive from different clients at different times, and only the platform sees the whole queue well enough to decide what can be merged. A stateless model keeps no state across requests, so batches can be packed freely. A stateful model carries history, such as a sequence that is mid-generation, and its state must stay bound to that sequence. Sequence batching manages the association between requests and sequences and the retention of their state; iterative sequences allow a sequence to keep joining batches while it generates, improving utilisation for long sequences.

The choice of batching policy sets the direction of the latency-versus-throughput trade-off. Dynamic batching generally buys higher batch utilisation by waiting within a window, which shows up as a combination of queue latency and compute latency changes. Operators should inspect both queue latency and compute latency; a single end-to-end latency number cannot separate queuing from execution.

## Ensemble pipelines and tensor mapping

The ensemble_models documentation describes a mechanism that composes preprocessing, inference and postprocessing into one ensemble model, with tensor mappings between stages declared explicitly in configuration. To an external caller the ensemble still behaves as a single model.

The value of an ensemble is that a fixed multi-stage flow becomes a platform asset. The caller sends one request and receives one result without knowing the internal model count or the tensor format conversions; the platform gains a configurable, reusable pipeline description that can be versioned. Whether a flow belongs in an ensemble depends on whether every caller must run it. When preprocessing and postprocessing recur across services, an ensemble reduces implementation divergence and keeps one version; when the logic varies significantly by business scenario, keeping it in application code is easier to iterate. Both choices can be justified; the failure mode to avoid is several services holding subtly different copies of the same preprocessing step.

## Configuration as a governance artifact

Returning to the initial question: Triton asks the deployer to answer four questions, namely which repository holds the model, which backend executes it, which batching policy applies, and whether it forms an ensemble pipeline. The answers live as directories and configuration text, making them reviewable, reversible and versionable governance artifacts.

Whether the configuration effort is justified depends on how often those dimensions change. A single stable model bears the full repository structure and configuration entries as overhead. If models, backends and pipelines change quarterly, explicit configuration returns more than its maintenance cost, because it centralises decisions that would otherwise be scattered across code, deployment scripts and informal agreements in a reviewable place.
`;export{e as default};
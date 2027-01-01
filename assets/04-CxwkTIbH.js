var e=`---
title: Architecture of an offline course assistant built with llama.cpp
date: 2026-09-04
category: ai-basics
summary: Moving a course assistant from a public service to a package installed on user machines shifts the architectural centre of gravity from peak throughput to packaging, quantization, and distribution.
tags: [framework, inference, serving, llama-cpp]
keywords: [llama.cpp, GGUF, quantization, local inference, offline deployment]
draft: false
---

A teacher's machine, a student's laptop, a Mac mini in a lab, and an edge workstation outside the server room are the four classes of device a course assistant must cover. Deploying to all of them makes the notion of going live inapplicable, because none of these machines can be logged into at any time to adjust configuration. This establishes the position of llama.cpp in the course-assistant context: a local application that can be installed offline on teacher computers, student laptops, lab Mac minis, and edge workstations, rather than a campus-wide public service. The central question shifts from peak concurrency to whether the model can be packaged, quantized, distributed, and run reliably on real devices.

## Preconditions for the delivery model

Before proceeding with the architecture, several premises must be confirmed: teachers and students work locally and offline; the campus network is restricted enough that cloud dependence is unreliable; privacy and local data control are significant requirements; target devices include Macs, CPU-only machines, and edge boxes; and the team accepts the model's behaviour after GGUF conversion and quantization.

The last premise is the one most often left vague. Quantization is not free: it trades output quality for reduced size and higher speed, and that cost is borne by question authors, teachers, and students alike. If no one is willing to confirm that output quality is acceptable, subsequent architectural discussion has no basis.

"Restricted network" also requires closer analysis. It covers not only access to the public internet but also whether an installer can reach dependency sources, whether the model must be downloaded on site, and whether an examination room permits any process with network access. These constraints change the deployment shape: an assistant that requires online activation cannot be used in a disconnected classroom.

If the actual requirement is a public question-answering platform with many students online simultaneously, llama.cpp is the wrong starting point, and forcing it into that role misaligns both the architecture and the requirement.

## Layered structure of a distributable artifact

The architecture along this route has four layers. The model artifact is a GGUF file with a chosen quantization level; the runtime is the llama.cpp CLI or the \`llama-server\` binary; the application layer is a desktop interface, a local web interface, or an on-machine agent; above these sit optional capabilities including JSON Schema constraints, embeddings, and local tool calls.

The ordering matters: artifact before runtime, runtime before interface. What the user receives is a file or an installer, not a model pulled from object storage at startup. GGUF is the model artifact that is packaged and distributed, and the quantization level determines the class of device on which it can run. The CLI is appropriate for a teacher to validate output first; \`llama-server\` converts the model into a local interface that the desktop interface, local web interface, or on-machine agent can call.

Optional capabilities should remain restrained. Optional means disabled by default and enabled only when needed. JSON Schema constraints, embeddings, and local tool calls each increase installation complexity and each add something that must be explained to users.

Another concern rarely central to server-side architecture is versioning: the version in students' hands must match the one in the teacher's, or described interfaces will not correspond and reported errors cannot be reproduced. Local delivery moves release management into the centre of the design, and both the update mechanism and backward compatibility require early answers.

## Divergence from platform-oriented routes

The primary problem here is not high-concurrency online scheduling but whether the model can reside on the user's own machine, work offline, and be installed, run, and distributed reliably. vLLM addresses its own class of problems; transplanting its approach into local delivery typically produces a server that becomes progressively faster while users still cannot complete installation. Local delivery bottlenecks usually occur in distribution and installation rather than inside the machine room.

## Principal risks

An oversized model is the first constraint encountered. When the user's machine cannot hold or run the model, distribution fails at the first step and subsequent design is irrelevant.

Over-aggressive quantization is more subtle. Lowering the quantization level repeatedly to fit smaller machines can leave the assistant answering unrelated questions, making the function effectively absent, while demonstrations seldom reveal the problem.

An insufficient security boundary is usually discovered only after an incident. Offline does not equal safe, and once an on-machine agent can invoke tools, output scope, tool permissions, and log storage locations must be determined during design rather than added after unexpected inputs occur.

Beyond these three lies operational durability. User machines sleep, memory is consumed by other programs, and the first load is slower than later ones. None of this originates in the model, yet all of it appears to users as a broken assistant. A server absorbs such fluctuations through monitoring and restarts; local delivery can only absorb them through design.

## The adaptation card

The final step is simple and effective: write an adaptation card for the target system.

> Target device, RAM and VRAM, model size, quantization type, offline or online, and whether a local API is provided, followed by a one-line conclusion: is the primary complexity of the course assistant online serving or local delivery?

If every entry on the card answers how the system is delivered into users' hands, the conclusion is local delivery and llama.cpp's position is settled. If the entries are QPS, concurrency, and cluster capacity, then llama.cpp should not appear on the card at all.

## Key points

- The core problem of an offline course assistant is packaging, quantization, and distribution rather than peak throughput.
- Artifact, runtime, application, and optional capabilities form a bottom-up layered structure.
- Model size, quantization strength, security boundaries, and runtime durability are the four principal risks.
- The adaptation card separates the sources of complexity in local delivery from those in online serving.
`;export{e as default};
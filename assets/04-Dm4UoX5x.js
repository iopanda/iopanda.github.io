var e=`---
title: Configuration boundaries for distribution, export, and profiling
date: 2026-09-04
category: ai-basics
summary: How Axolotl folds hardware topology, adapter merging, quantization, serving, and profiling into a single configuration, and where a single framework's boundary lies.
tags: [framework, training, fine-tuning, axolotl, distributed, export]
keywords: [Axolotl, FSDP, tensor parallelism, context parallelism, LoRA merging, profiling]
draft: false
---

An Axolotl configuration that runs on one GPU usually contains a model, a dataset, adapter settings, and a few training hyperparameters; a few dozen lines of YAML describe a complete experiment. Once the experiment spans multiple GPUs or nodes, distributed launch, adapter merging, profiling, and inference serving are often delegated to external scripts, and the configuration covers only the normal training path. Axolotl keeps these stages inside one configuration. The engineering-boundary question can therefore be stated as follows: how far must a configuration reach before a team can rely on it as a long-lived training system?

That reach determines what the configuration is. A file that describes only what to train is a lab script. A file that also records the hardware topology, the parallel scheme, how artefacts are merged and delivered, and how performance problems are captured becomes a team-level work product. The benefit is reproducibility and traceability. The cost is rising configuration complexity and an inherent limit on what a single framework can govern.

## The training lifecycle covered by configuration

The capabilities listed in the README and AGENTS.md fall into lifecycle groups. FSDP1/FSDP2, DeepSpeed, multi-node execution, Ray, sequence parallelism, context parallelism, and expert parallelism belong to the execution layer. merge-lora, export, and quantization belong to artefact formation. vllm-serve and inference belong to the serving layer. Profiling belongs to diagnosis. Each item has a more specialised alternative when viewed in isolation; Axolotl's contribution is to make them share one description and make that description repeatable.

The direct effect of this consolidation is that variables are isolated at the configuration layer. Changing the parallel strategy leaves data and template fields untouched; changing the inference backend leaves training hyperparameters untouched; comparing two experiments reduces to a field-level difference. Reproduction moves from rewriting scripts to editing fields, and artefact provenance no longer depends on remembering the launch command.

The same reach also defines the framework's limits. Configuration fields can carry hardware topology, export flows, and diagnostic switches, but they cannot carry quota allocation, artefact audits, edit permissions, or rollback procedures. When those concerns dominate, what is missing is a platform layer rather than another configuration field. A second risk runs in the opposite direction: an oversized YAML file can be harder to read than several scripts, because the reader assumes it has one coherent interpretation.

## Declaring parallel dimensions and hardware topology

The \`examples/distributed-parallel\` directory shows combinations of FSDP with tensor parallelism and context parallelism, and of HSDP with tensor parallelism across nodes, all expressed as YAML fields. The dimensions differ in what they split. Fully sharded data parallelism (FSDP) shards model parameters, gradients, and optimizer states across a data-parallel group. Tensor parallelism splits matrix multiplications inside a layer. Context parallelism splits the sequence dimension to reduce activation memory for long sequences. HSDP shards within a node and replicates across nodes. The combination determines communication volume, memory footprint, and scalability.

With only FSDP enabled, the model-state memory held by each GPU can be approximated as

$$
M_{\\mathrm{state}} \\approx \\frac{M_{\\mathrm{param}} + M_{\\mathrm{grad}} + M_{\\mathrm{opt}}}{N_{\\mathrm{FSDP}}}
$$

where $N_{\\mathrm{FSDP}}$ is the size of the sharding group. Tensor parallelism and context parallelism share layer computation and activations, so the three memory sources must be checked together when dimensions are combined.

Recording the combination in configuration rather than a launch script buys comparability. A poor combination often raises no explicit error; it appears as an unusual drop in throughput, or as an out-of-memory failure several hundred steps into training. Configuration fields let two runs be compared field by field and give the validation of a combination a concrete basis.

## Merging, quantization, and serving

The three commands in \`AGENTS.md\` cover the stages after training:

\`\`\`bash
axolotl merge-lora config.yaml
axolotl vllm-serve config.yaml
axolotl inference config.yaml
\`\`\`

The commands share one configuration, and they point at the places where training systems most often break. When training and inference configurations drift apart, nobody can state which template a checkpoint was trained with. When adapter merging lives in scripts scattered across personal directories, the merge process becomes untraceable. When the serving side for RL or GRPO is built separately, the model version that training sees and the one serving exposes gradually diverge. Axolotl also provides \`axolotl export config.yaml\` for GGUF export, aimed at inference environments such as llama.cpp and Ollama.

Quantization sits in the same configuration world. It is commonly treated as an inference-side optimisation, but once it is a training field, whether a release used quantization and how metrics changed becomes a recorded, comparable experimental variable instead of a verbal agreement in a deployment document. Sharing configuration across merging, inference, and serving is an admission that training artefacts must be delivered. The deliverable changes from a checkpoint directory to a checkpoint plus the configuration that produced it. For a solo experiment the difference is small; for a team inheriting a run from several months earlier, it is the basis for verifying provenance and reproduction conditions.

## Profiling as a configuration concern

The SFT agent documentation writes profiler steps, traces, and memory snapshots into the semantics of the configuration. This placement treats diagnosis as part of the configuration lifecycle rather than an emergency response after training misbehaves. A slower run, a memory spike, or an unusual communication share is usually explained by a snapshot from a specific step. Whether a snapshot is kept, where it is stored, and which configuration it belongs to depends on whether the process reserved a place for it. A configuration field is that place.

A snapshot must also correspond to a configuration. Without a configuration record, a snapshot opened a month later is an isolated set of numbers; with one, the difference between two runs can be attributed to a specific layer. Diagnosis is worth more than a switch because it allows parameters, parallel strategy, and observed performance to be analysed together. A framework that delegates all of this to external scripts honestly covers only the happy path: the part of real training that fails stays outside its configuration.

## Where the boundary lies

Combining the stages produces the following boundary:

| Question | Conclusion |
|---|---|
| Where distribution lives | part of the training configuration, not a separate launch script |
| Why merging and serving belong in configuration | artefacts must be deliverable and traceable |
| Why profiling belongs in configuration | diagnosis is part of training and must align with parameters and parallelism |
| The outer limit | once organisational governance needs a platform, a single framework reaches its ceiling |

That last row deserves expansion. A configuration can absorb hardware topology, export flows, and diagnostic switches; it cannot absorb the organisation: teams competing for quota, audits of training artefacts, permission to edit a configuration, and rollback after a failed run. When those concerns dominate, the gap is platform capability. A plain test for whether the configuration layer has reached its limit is that every environmental difference requires a change to framework code.

## Takeaways

- The reach of a configuration defines its role: a lab script when it only describes the training target, a team artefact once it covers topology, export, serving, and diagnosis.
- FSDP, tensor parallelism, context parallelism, and HSDP split model state, in-layer matrices, sequence positions, and node-local shards respectively; declaring combinations in configuration makes them comparable.
- Merging, quantization, inference, and serving in one configuration turn a checkpoint and its generating configuration into a traceable deliverable.
- Profiling fields allow parameters, parallel strategy, and performance snapshots to be correlated.
- A single framework cannot govern quotas, permissions, and auditing, and configuration bloat erodes readability.
`;export{e as default};
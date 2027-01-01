var e=`---
title: "Choosing Between Retrieval, Fine-Tuning, and Prompting"
date: 2026-10-30
category: ai-basics
summary: A selection method for retrieval-augmented generation, fine-tuning, and prompt engineering based on knowledge freshness, behavioral reliability, and cost structure.
tags: [RAG, fine-tuning, engineering]
keywords: [retrieval-augmented generation, supervised fine-tuning, prompt engineering, context window, cost structure]
draft: false
---

Retrieval-augmented generation (RAG), fine-tuning, and prompt engineering are often compared as a single set of alternatives, yet they act on different objects. Prompt engineering changes the instructions and examples present at inference time, RAG changes the external knowledge available in the input context, and fine-tuning changes the behavioral distribution encoded in model parameters. Because the three differ in cost structure and failure mode, selection should first identify the layer of the problem and then compare implementation costs. This section gives a decision method organized around knowledge freshness, behavioral reliability, and cost structure, and covers combined designs and common misconceptions.

## The layer each tool acts on

Prompt engineering constructs instructions, examples, and context on every call. It is cheap to change and fast to iterate, and its effectiveness is bounded by the context window, example quality, and the model's instruction-following ability. RAG retrieves document fragments before inference and places them in context, which makes the knowledge source replaceable, updatable, and citable; retrieval quality, chunking strategy, and ranking determine the ceiling on answer quality. Fine-tuning updates parameters through additional training and is suited to fixing output formats, task patterns, and domain register. It carries higher training and data-preparation costs, and knowledge updates require retraining or continual fine-tuning. The three are not mutually exclusive; production systems typically use two of them, assigning knowledge supply and behavioral constraint to separate components.

## Knowledge freshness and behavioral constraint

Working with facts the model does not know usually means information published after the training cutoff, internal organizational documents, or business information that changes frequently. Writing such knowledge into parameters is inefficient and hard to validate, and the model may confuse similar entities or generate hallucinations during reformulation. RAG is therefore the preferred mechanism, paired with a verifiable citation chain. When the source is stable and large, fine-tuning can compress context and reduce per-call cost, but a retrieval path should remain for updates.

Cases where the model knows the material but gets it wrong include faulty task decomposition, output-format drift, and inconsistent judgment criteria. These should first be expressed through prompts and a few examples that define an input-output contract, after which fine-tuning can be considered. Fine-tuning improves consistency in format and tone, but its constraints are encoded probabilistically in parameters and do not constitute a hard guarantee. When strict structure is required, structured output, schema validation, and retry logic should accompany training. Treating fine-tuning as "rules written into the weights" overstates its reliability and overlooks degradation on out-of-distribution inputs.

## Cost structure

A common selection error is to treat implementation difficulty as the cost. Actual cost is determined by call volume, context length, and maintenance period. Prompting and RAG incur per-call cost that grows with context length; retrieval adds construction, storage, and refresh of a vector index; fine-tuning adds training cost, annotation cost, and retraining cost after a base-model upgrade. The two can only be compared at a defined call scale.

$$
C_{\\text{total}} = N \\cdot \\left( T_{\\text{in}} + T_{\\text{retrieved}} \\right) \\cdot p + C_{\\text{train}} + C_{\\text{index}}
$$

Here $N$ is the number of calls, $T$ is a token count, $p$ is the price per token, and $C_{\\text{train}}$ and $C_{\\text{index}}$ are training and index-maintenance costs. When call volume is high enough and repeated examples occupy enough of the context, the fixed cost of fine-tuning can be amortized. When call volume is low or knowledge changes often, the combination of retrieval and prompting is more economical.

## Selection order and combined designs

The default order is to define the problem with prompt engineering, then supply facts through retrieval, and only then evaluate whether fine-tuning is warranted. The reason is that each earlier step tests whether the problem itself is well defined, while fine-tuning can hide errors made at the definition stage: a model can learn a format without resolving ambiguity in the task description. Combined designs typically use retrieval for facts and fine-tuning for format and domain register, assigning the two to the knowledge layer and the behavior layer respectively. The boundary between retrieved material and training data should be fixed before experiments, so that content requiring real-time updates is not written into weights.

## Misconceptions and evaluation

Common misconceptions include the belief that RAG eliminates hallucination, that fine-tuning is equivalent to injecting knowledge, and that prompting is always cheapest. Retrieval supplies evidence, and a model may still ignore or misread it. Fine-tuning changes the output distribution rather than a factual database. Prompting cost can exceed training cost under long contexts and high call frequency. Evaluation should measure answer accuracy, citation verifiability, format compliance, latency, and cost per request on the same sample set. A design that works only on the example set should be rechecked on out-of-distribution samples, since fine-tuning and retrieval degrade differently.

## Key points

- Separate knowledge, behavior, and context layers before comparing the three tools.
- Prefer retrieval for fact updates and fine-tuning for behavioral stability; compute cost at an explicit call scale.
- Fine-tuning is not a hard constraint; strict formats need structured output and validation.
- Combined designs typically let retrieval supply facts and fine-tuning fix format.
- Evaluation should cover accuracy, verifiability, format compliance, latency, and cost.
`;export{e as default};
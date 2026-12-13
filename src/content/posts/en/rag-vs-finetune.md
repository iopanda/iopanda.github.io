---
title: Fine-tuning, RAG, or prompting — when to use which
date: 2026-10-30
category: ai-basics
summary: Three questions decide it — does the knowledge change, does the behaviour need fixing, and can you afford it.
tags: [RAG, fine-tuning, engineering]
---

Model-choice discussions turn into team sports quickly. In practice these three tools solve problems at different layers, so first work out which layer you are on.

## Three questions

1. **The model does not know something** — use RAG. Retrieval pulls knowledge on demand, and editing a document is editing behaviour, with no retraining.
2. **The model knows it but gets it wrong** — try prompts and a few examples first, then consider fine-tuning.
3. **Output format, tone, and judgement must be extremely stable** — fine-tuning is more reliable, because the constraint is written into the weights rather than hoped for in the context window.

## The cost ordering is not fixed

Many people assume prompting is always cheapest. In long-context settings, stuffing tens of thousands of tokens of examples into every call quietly costs more than one fine-tune. Work backwards from call volume and context length, not from implementation difficulty.

## My default order

Define the problem with prompts, fill in facts with RAG, and only then touch fine-tuning. Do it the other way round and you tend to end up with a well-trained model pointed at the wrong job.

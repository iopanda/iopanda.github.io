---
title: What attention is actually computing
date: 2026-11-18
category: ai-basics
summary: Put QKV back into the intuition of a dictionary lookup, then see why it trains more easily than an RNN.
tags: [Transformer, attention, fundamentals]
---

The first time I read the Transformer paper, what nearly stopped me was not the math. It was why those three letters suddenly appeared.

## Start with an intuition

What attention does is, at heart, **a weighted average**. You hold a query — "which positions should I care about right now" — and compare it against the key each position offers. That gives you a set of weights, which you then use to average the corresponding values.

In one sentence: **use my question to score how relevant each of your facts is, then take your content back in those proportions.**

## Why the scaled dot product

Dot-product similarity is fine. The problem is dimensionality. As dimensions grow, the variance of the dot product grows with them, and after softmax the result collapses toward one-hot — leaving gradients thin enough to vanish.

Dividing by √d pulls the variance back to a constant so softmax stays in a range where gradients still behave. It is not the only mathematically valid choice, just the cheapest one.

## A detail that is easy to miss

Attention itself has no sense of position. Shuffle the words and feed them in again: the result depends only on pairings, never on order. So positional encoding is not a garnish — it is the precondition for the model to understand word order at all.

Once that clicks, a lot of variants (relative position, RoPE, ALiBi) read as patches for the same shortcoming.

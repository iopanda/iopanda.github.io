var e=`---
title: "Scaled dot-product attention: computation and numerical rationale"
date: 2026-11-18
category: ai-basics
summary: Examines the query, key, and value projections behind scaled dot-product attention, the variance argument for the scaling factor, permutation equivariance, and the training advantages over recurrent networks.
tags: [Transformer, attention, fundamentals]
keywords: [attention mechanism, scaled dot-product attention, positional encoding, permutation equivariance, self-attention]
draft: false
---

Attention is the operation a Transformer uses to aggregate information within a sequence. Each position forms a query, compares it with a key supplied by every position, and uses the resulting scores to take a weighted sum of the corresponding values. The computation contains no recurrence and no fixed window, so all positions can be processed in parallel. This section follows that structure, covering where queries, keys, and values come from, why the dot product is divided by $\\sqrt{d_k}$, and why positional information must be added before order can be represented.

## Attention as content-based retrieval

Let the input be $X\\in\\mathbb{R}^{n\\times d_{\\text{model}}}$, with one row per position. The output at position $i$ is

$$
\\mathbf{o}_i=\\sum_{j=1}^{n}\\alpha_{ij}\\mathbf{v}_j,\\qquad \\alpha_{ij}=\\frac{\\exp(e_{ij})}{\\sum_{l=1}^{n}\\exp(e_{il})}
$$

where $e_{ij}$ is the similarity between query $\\mathbf{q}_i$ and key $\\mathbf{k}_j$. The weights are non-negative and sum to one over $j$, so the output is a convex combination of value vectors, that is, a weighted average. What separates it from a fixed average is that the weights depend on the content of query and key and therefore change with the input. Reading the query as a retrieval request, the key as an index entry, and the value as the payload attached to that entry accounts for every part of the operation.

## Origins of queries, keys, and values

Each Transformer layer applies three linear projections to the same input:

$$
Q=XW_Q,\\quad K=XW_K,\\quad V=XW_V
$$

The three projection matrices are learned independently, so one input vector can carry different content in each role. This separation lets the query and key spaces develop a matching relation during training while the value space concentrates on the information being moved. A single set of projections defines one attention computation. Practical models use multi-head attention: $h$ independent projection sets run in parallel, and their outputs are concatenated and linearly transformed again. Different heads can learn different positional patterns or relation types, at the cost of a proportionally smaller dimension per head; total computation remains close to that of a single head.

## Numerical role of the scaling factor

The dot product is a reasonable similarity measure, but its scale grows with dimension. Suppose the components of $\\mathbf{q}$ and $\\mathbf{k}$ are independent, have mean zero, and have unit variance. Their dot product then has mean zero and variance $d_k$. As the dimension increases, the standard deviation of the logits increases, the inputs to softmax spread out, and the output distribution sharpens. When one term approaches 1 and the rest approach 0, the Jacobian of softmax approaches zero, and gradients passing through the layer become very small. Dividing by $\\sqrt{d_k}$ restores constant variance:

$$
\\mathrm{Var}\\left(\\frac{\\mathbf{q}\\cdot\\mathbf{k}}{\\sqrt{d_k}}\\right)=\\frac{d_k}{d_k}=1
$$

The derivation assumes unit variance, which real activations do not strictly satisfy, but it captures the purpose of the factor: to control logit scale rather than to redefine similarity. The choice of scaling is empirical. Additive attention and cosine similarity are also viable, and the advantage of the dot product is that it maps directly onto matrix multiplication, which is cheap on accelerators.

## Permutation equivariance and positional information

Self-attention without positional information is permutation equivariant: permuting the rows of the input permutes the outputs in the same order. In unmasked, bidirectional attention, the output at each position is a weighted sum of all value vectors whose weights depend only on query-key pairings, not on indices. Changing the input order does not preserve the output vectors; it reorders them. Attention therefore cannot tell which item came first. Position must be injected from outside, through sinusoidal encodings, learned position vectors, relative position biases, rotary position embeddings (RoPE), or ALiBi. A causal mask hides future positions and adds directionality, but it supplies only a relative ordering constraint and no absolute position.

## Training differences from recurrent networks

A recurrent neural network updates a hidden state one step at a time. A sequence of length $n$ requires $n$ sequential operations, and the path between any two positions has length $O(n)$, so gradients accumulated over repeated products tend to decay. Self-attention connects any two positions directly, with path length $O(1)$, and the whole layer runs in parallel. This is why it trains efficiently on modern accelerators and handles long-range dependencies more comfortably. The cost is quadratic growth in sequence length: one layer requires $O(n^2 d)$ time and memory, which becomes significant for long inputs. Sparse attention, linear attention, and IO-aware exact attention implementations all address that cost.

Attention weights should not be read directly as an explanation of a model's decision. They describe how information is mixed; later layers transform the mixture again.

## Key points

- Attention takes a weighted average of value vectors, with weights from content similarity between queries and keys, normalized by softmax.
- Queries, keys, and values come from three independent linear projections; multi-head attention applies the same operation in several subspaces in parallel.
- Dividing by $\\sqrt{d_k}$ keeps the variance of dot-product logits constant and prevents softmax saturation from shrinking gradients.
- Self-attention is permutation equivariant; word order depends on positional encodings or causal masks for its representation.
- Parallel computation and an $O(1)$ information path are the main advantages over recurrent networks, and quadratic complexity is the main limitation.
`;export{e as default};
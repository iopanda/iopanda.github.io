var e=`---
title: Attention mechanisms: Query-key matching and scaled dot-product attention
date: 2026-09-02
category: ai-basics
summary: Attention weights positions through query-key matching and aggregates value vectors; scaled dot-product and multi-head forms enable parallel training at quadratic cost.
tags: [attention, transformers]
keywords: [attention mechanism, query-key-value, scaled dot-product attention, self-attention, multi-head attention, quadratic complexity]
draft: false
---

An attention mechanism computes the representation for one position by assigning a dynamic weight to every position in the input sequence and taking a weighted sum of their value vectors. The weights are not fixed in advance; they are derived from a query at the current position and keys at candidate positions, and they change with the input. The projection matrices that produce queries, keys and values are learned during training.

Attention splits each token's representation into three roles. The query states what the current position is looking for, the key indexes what each candidate position offers, and the value is the content that is aggregated. Matching happens between query and key; aggregation happens between the resulting weights and the values. A retrieval analogy helps: the query is a search request, the key is a catalogue entry, and the value is the item the entry points to. The difference is that attention assigns continuous weights to all positions instead of returning a single result, which is why it is described as a soft lookup.

In encoder-decoder machine translation, Bahdanau et al. (2014) let the decoder weight encoder positions at every generation step, easing the bottleneck of a fixed-length context vector. Vaswani et al. (2017) made attention the central building block of the Transformer and removed recurrence.

## Replacing recurrence

Before 2017, sequence modelling was dominated by recurrent neural networks (RNNs) and their LSTM variants. An RNN reads tokens one at a time, compresses history into a hidden state and passes that state forward. The structure has three limitations.

Long-range dependencies: information between distant positions must cross several time steps of nonlinear transformation, gradients can vanish or explode during backpropagation, and distant dependencies become hard to learn.

The fixed-vector bottleneck: an encoder-decoder model compresses the whole source sentence into a fixed-length vector, and the longer the sentence, the less information that vector can carry. Bahdanau et al. called this vector a bottleneck and let the decoder access encoder positions directly.

Sequential computation: the computation at position t depends on the hidden state at position t−1, so training cannot parallelize across the sequence. Attention scores every pair of positions, can be expressed as matrix multiplication, and lets a GPU compute all positions in one pass.

| Architecture | Path between positions | Training parallelism | Cost per sequence |
|---|---|---|---|
| RNN and variants | Grows linearly with distance | Sequential over time steps | O(n) |
| Convolutional network | Grows with depth; one layer covers a local window | Parallel across layers | O(n·k) per layer, k the kernel size |
| Attention | Direct interaction between any pair | Full parallel across the sequence | O(n²) |

Attention makes positional distance an explicit term in the computation rather than a path length through recurrent steps, at the cost of quadratic growth in sequence length. A convolutional network trades local receptive fields for linear per-layer cost and needs stacked layers to cover long distances.

## Scaled dot-product and multi-head attention

Scaled dot-product attention takes query, key and value matrices and is defined as:

$$
\\mathrm{Attention}(Q,K,V) = \\mathrm{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V
$$

Q, K and V come from the input through three learned projections, and d_k is the key dimension. The computation has four steps: multiply Q by the transpose of K to obtain a score matrix; divide by √d_k; apply softmax over rows; multiply the weights by V.

\`\`\`mermaid
flowchart LR
  Q[Query Q] --> S["QK^T / sqrt(d_k)"]
  K[Key K] --> S
  S --> SM[Row-wise Softmax]
  SM --> O["Weights × Value V"]
  V[Value V] --> O
  O --> R[Attention output]
\`\`\`

The scaling factor addresses variance. If the components of queries and keys are independent with mean 0 and variance 1, the dot product has variance about d_k. Larger dimensions push scores into the saturated region where softmax gradients approach zero; dividing by √d_k restores unit variance and keeps gradients in a trainable range. The original paper also tested additive attention for small d_k; its computational complexity was close, but the dot-product form maps onto heavily optimized matrix multiplication and runs faster with less memory, so it became the default.

### Multi-head attention

Multi-head attention projects the input into several subspaces, computes an attention in each one in parallel, concatenates the results and applies one linear transform:

$$
\\mathrm{MultiHead}(Q,K,V) = \\mathrm{Concat}(\\mathrm{head}_1,\\dots,\\mathrm{head}_h)W^O
$$

$$
\\mathrm{head}_i = \\mathrm{Attention}(QW_i^Q, KW_i^K, VW_i^V)
$$

Each head can attend to different positions and relations, for instance one head tracking coreference while another captures syntactic adjacency. The original model uses d_model = 512 and 8 heads, giving each head a dimension of 64. Because each head is compressed to 1/h of the width, a multi-head layer has roughly the same parameter count as a single head of full width; the number of heads does not inflate parameters linearly.

## Masks, variants and computational cost

Attention has three common forms according to where queries and keys come from. Self-attention takes Q, K and V from the same sequence and is used inside the encoder or decoder, where every position sees the others. Cross-attention takes queries from the decoder and keys and values from the encoder, importing source-side information into generation. Causal attention masks future positions in a decoder: the upper triangle of the score matrix is set to negative infinity, so softmax yields weight 0 there and the model predicts the next token using only tokens already generated.

Self-attention takes O(n²) time and memory in sequence length n. At n = 8192 the score matrix has about 67 million entries, and that matrix alone dominates memory use; doubling the sequence length roughly quadruples computation and memory. FlashAttention leaves the mathematics unchanged and reduces reads and writes through tiling and IO-aware scheduling, lowering memory from O(n²) to O(n) while time remains O(n²). Sparse or sliding-window attention restricts each position to a neighbourhood, and the sliding window used by Mistral reduces per-layer cost to O(n·w). Autoregressive generation also caches past keys and values as a KV cache, trading memory for not recomputing history at every step.

Attention weights can suggest which positions a model looked at, but they are also affected by other heads, residual connections and layer composition. They serve as diagnostic clues, not as causal explanations. Query-key similarity weighting values is formally a soft retrieval; retrieval-augmented generation performs hard selection of the top few results. The shared structure is intentional, and the difference is continuous weighting versus discrete selection.

## Key points

- Attention matches queries to keys, weights value vectors, and adapts its weights to the input; it is a differentiable soft lookup.
- It replaces recurrent dependence with explicit position matching, shortening long-distance paths and enabling parallel training at quadratic cost.
- Dividing by √d_k controls dot-product variance and prevents softmax saturation; multiple heads extract relations in separate subspaces at roughly single-head parameter cost.
- Self-attention, cross-attention and causal attention suit encoding, encoder-decoder interaction and autoregressive generation respectively.
- FlashAttention, sparse or sliding-window attention and KV caching reduce the cost of the quadratic term; attention weights remain interpretability clues.

## References

- [Vaswani et al., NeurIPS 2017](https://arxiv.org/abs/1706.03762)
- [Bahdanau et al., Neural Machine Translation by Jointly Learning to Align and Translate (ICLR 2015)](https://arxiv.org/abs/1409.0473)
- [Alammar: The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/)
- [Dive into Deep Learning: Attention Mechanisms and Transformers](https://d2l.ai/chapter_attention-mechanisms-and-transformers/index.html)
`;export{e as default};
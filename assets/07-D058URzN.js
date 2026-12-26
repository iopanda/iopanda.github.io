var e=`---
title: The Transformer architecture: Components and architectural variants
date: 2026-09-02
category: ai-basics
summary: The Transformer stacks self-attention, feed-forward networks, residual connections and normalization without recurrence; its encoder, decoder and combined forms yield three mainstream variants.
tags: [transformers]
keywords: [Transformer architecture, self-attention, multi-head attention, positional encoding, residual connections, architectural variants]
draft: false
---

The Transformer is a neural network architecture built around attention as its central component. It removes the step-by-step recurrence used to process tokens and instead handles the whole sequence through matrix multiplication, a design that underpins current large language models. One set of components serves both understanding and generation, with masks and module composition distinguishing task forms.

In 2017, Vaswani and seven co-authors presented the Transformer at NeurIPS. Earlier sequence-to-sequence models relied on RNNs or their variants; a recurrent structure forces training to unfold along time steps, and the path between distant positions grows with distance. The Transformer removes recurrence and delegates information exchange between positions to attention, combining multi-head attention, feed-forward networks, residual connections and layer normalization into stackable layers. On WMT 2014 English-to-German translation, the paper reports 28.4 BLEU for the big configuration, above earlier ensemble systems, after training on 8 P100 GPUs for about 3.5 days.

## From sequence to representation

The Transformer does not read text directly; its input is a sequence of integer IDs. The pipeline is: tokenize, look up an embedding for each token to obtain a d_model-dimensional vector, add positional encoding, pass the sequence through N encoder or decoder layers, and finally map to vocabulary probabilities with a linear layer and softmax. The embedding layer maps discrete tokens to continuous vectors; positional encoding is added to the embedding so that the same token at different positions receives a different representation.

\`\`\`mermaid
flowchart TB
  A[Token sequence] --> E[Embedding + positional encoding]
  E --> B[Multi-head self-attention]
  B --> C[Residual and layer normalization]
  C --> F[Feed-forward network]
  F --> G[Residual and layer normalization]
  G --> H[Output representations]
\`\`\`

The original paper constructs positional encoding with sine and cosine functions:

$$
PE(pos, 2i) = \\sin\\left(\\frac{pos}{10000^{2i/d_{model}}}\\right)
$$

$$
PE(pos, 2i+1) = \\cos\\left(\\frac{pos}{10000^{2i/d_{model}}}\\right)
$$

Here pos is the position and i the dimension index. The formula computes any position directly without learned parameters; later models adopted learned embeddings, relative position encoding or rotary position embedding (RoPE).

The encoder and decoder each stack N identical layers. An encoder layer contains two sublayers: multi-head self-attention and a feed-forward network. A decoder layer adds a cross-attention sublayer between them and applies a causal mask in self-attention so that a position cannot see future tokens. Every sublayer has a residual connection and layer normalization: the sublayer output is added to its input and normalized before the next sublayer.

The feed-forward network consists of two linear transformations and an activation. The first expands the dimension from d_model to an inner dimension, and the second projects back to d_model. The original paper uses an expansion factor of 4 and ReLU; later models commonly use smoother activations such as GELU. Attention projections and the feed-forward network account for most parameters, and their sizes scale by fixed ratios across model sizes.

The base configuration in the original paper is:

| Item | Base configuration |
|---|---|
| Encoder layers | 6 |
| Decoder layers | 6 |
| d_model | 512 |
| Attention heads | 8 |
| Per-head dimensions d_k, d_v | 64 |
| Feed-forward inner dimension | 2048 |
| Dropout | 0.1 |

Attention lets every position access all positions in the sequence, so path length no longer grows with distance. Positional encoding supplies word order, the feed-forward network provides a per-position nonlinear transform, and residuals with normalization support optimization across stacked layers. Removing any of these components changes model behaviour substantially.

## Three architectural variants

Three mainstream architectures use different subsets of these components.

| Variant | Components | Attention pattern | Representative models | Typical tasks |
|---|---|---|---|---|
| Encoder-only | Encoder | Bidirectional self-attention | BERT, RoBERTa | Understanding, classification, extraction, embeddings |
| Decoder-only | Decoder | Causal self-attention | GPT, Llama | Generation, dialogue, completion |
| Encoder-decoder | Encoder and decoder | Bidirectional encoding with causal and cross-attention in the decoder | T5, BART | Translation, summarization, rewriting |

An encoder-only architecture suits understanding a complete input: every position sees context on both sides, and the output feeds classification or retrieval directly. A decoder-only architecture suits autoregressive generation: each position sees only earlier content, and a causal mask lets training proceed in one pass. An encoder-decoder architecture keeps both ends: the encoder processes the source sequence and the decoder accesses its output through cross-attention during generation.

All three variants share the same components, and their differences lie in mask patterns and module composition. Bidirectional, causal and cross-attention correspond to understanding, generation and interaction between the two sides. An architecture name does not determine capability; BERT and GPT differ mainly in training objective and data, while their components come from the same family.

## Strengths, boundaries and limitations

The main advantage over RNNs is training parallelism: a recurrent structure requires serial computation along time steps, while self-attention can be written as matrix operations over the whole sequence. The architecture also makes no locality assumption; any two positions can interact directly, so long-range dependencies do not accumulate linearly with depth. Positional encoding injects order explicitly, filling the information lost when recurrence is removed.

Self-attention brings O(n²) time and memory cost. Doubling sequence length roughly quadruples the score matrix; FlashAttention reduces memory traffic through tiling, and sparse, sliding-window or linear attention methods attempt to cut the quadratic term. In long-context settings, both the range of positions that can be distinguished and the attention distribution over long sequences are constrained by the training budget, so window size does not grow without cost.

Positional encoding is a required component. Without position information, self-attention is permutation-equivariant: shuffling the tokens merely shuffles the outputs, and the model cannot distinguish word order. Order must therefore be injected from outside; attention itself does not provide it.

The Transformer supplies a computational skeleton, not knowledge. Translation, question answering and code generation come from pretraining data, training objectives and compute scale together; the same architecture behaves differently under different data and configurations. Understanding the components helps analyse model behaviour, but it cannot establish the capability ceiling of a specific model.

## Key points

- The Transformer removes recurrence and stacks multi-head self-attention, feed-forward networks, residual connections and layer normalization, enabling parallel training over the sequence.
- Attention connects any two positions directly and positional encoding injects order; together they replace the role recurrence played in positions and dependencies.
- Encoder-only, decoder-only and encoder-decoder variants are distinguished by module composition and mask patterns, and serve understanding, generation and conditional generation.
- Quadratic complexity and long-context cost bound the architecture; FlashAttention and sparse or sliding-window attention are common mitigations.
- The architecture supplies a skeleton, while capability depends on pretraining data, objective and scale; component analysis cannot replace evaluation of a specific model.

## References

- [Vaswani et al., NeurIPS 2017](https://arxiv.org/abs/1706.03762)
- [Google AI Blog: Transformer: A Novel Neural Network Architecture for Language Understanding](https://blog.research.google/2017/08/transformer-novel-neural-network.html)
- [Hugging Face NLP Course: Transformers](https://huggingface.co/learn/nlp-course/chapter1/1)
- [Alammar: The Illustrated Transformer](https://jalammar.github.io/illustrated-transformer/)
`;export{e as default};
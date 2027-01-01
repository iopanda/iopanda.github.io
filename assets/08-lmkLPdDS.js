var e=`---
title: The decoder-only Transformer: causal attention and deep-network stability
date: 2026-09-02
category: ai-basics
summary: A decoder-only Transformer restricts each position to past tokens through a causal mask and keeps deep stacks numerically stable with residual connections and layer normalization; causality is confirmed by a single-token perturbation test.
tags: [model-pretraining, transformer]
keywords: [decoder-only architecture, causal mask, self-attention, residual connection, layer normalization]
draft: false
---

The data pipeline supplies batches of \`(x, y)\`; the model side of the task is a teaching-scale decoder-only Transformer that reads those batches and emits vocabulary scores at every position. Three structural constraints must be settled before implementation: the model has no separate encoder or cross-attention, attention has to hide future positions, and residual connections together with layer normalization control gradients and activation scale in deep stacks.

## Scope and data flow of the decoder-only architecture

The decoder Transformer keeps only the decoder half: the input is a preceding token sequence, and the output is an unnormalized score at each position for the next token. There is no separate encoder and no cross-attention; all attention operates inside the input sequence, which allows autoregressive generation one token at a time.

| Dimension | Explanation |
|---|---|
| objective match | pretraining predicts the next token from the prefix, and each position's output corresponds to exactly one such prediction; no separate masked language modeling objective is required |
| training and generation agree | training conditions on the past to predict the future, and generation conditions on the history just written; both have the same conditional structure |
| engineering ecosystem | GPT models and mainstream open models such as Llama, Mistral and Qwen are decoder-only, so kernels and training practice carry over directly |

The data flow is:

\`\`\`mermaid
flowchart LR
    A[token ids: B × T] --> B[token embedding]
    B --> C[add position embedding]
    C --> D[N decoder blocks]
    D --> E[LayerNorm]
    E --> F[linear head]
    F --> G[logits: B × T × V]
\`\`\`

Here \`B\` is batch size, \`T\` is context length and \`V\` is vocabulary size. \`logits\` are unnormalized scores, not token ids: cross entropy consumes them during training, and generation converts them to probabilities later.

The configuration is \`vocab_size=2000\`, \`context_length=128\`, \`d_model=128\`, \`n_heads=4\`, \`n_layers=4\`. The constraint \`d_model % n_heads == 0\` must hold; otherwise the 128-dimensional representation cannot be split evenly into four heads, each with \`head_dim = 32\`.

## Causal masking and the flow of attention information

Self-attention computes pairwise similarity scores, normalizes them with softmax, and forms a weighted sum of value vectors:

$$
\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}\\left(\\frac{QK^\\top}{\\sqrt{d_k}}+M\\right)V
$$

where $d_k$ is the per-head dimension and $M$ is the mask matrix: allowed positions take 0 and forbidden positions take negative infinity. Without the mask, position 3 can read positions 1 and 10, so attention is bidirectional. That property suits encoding tasks but causes information leakage in next-token prediction: if position 3 can see the token at position 4 while predicting it, the optimal strategy is to copy the answer, and the loss falls close to zero even though generation never has that token available.

The asymmetry between training and generation makes the problem worse. During training the whole text is present and the future really exists; during generation it has not been produced yet. Allowing access to future tokens during training teaches a shortcut that depends on them, so validation loss can be low while generation fails to reproduce it.

Removing labels does not eliminate the leakage. Labels are only comparison targets for the loss; removing the label at a position merely excludes that position from the loss, while future tokens in the input still propagate through attention to earlier positions.

The causal mask is applied before the softmax by masking the upper triangle:

\`\`\`python
mask = torch.tril(torch.ones(T, T, dtype=torch.bool, device=x.device))
scores = scores.masked_fill(~mask, float("-inf"))
weights = torch.softmax(scores, dim=-1)
\`\`\`

Since \`exp(-inf)\` is zero, masked positions get zero weight and the visible weights still sum to one. Two mistakes recur. Zeroing weights after the softmax leaves the remaining weights unnormalized and distorts the output scale. Treating the mask as an ordinary tensor rather than a buffer means it will not move with \`.to(device)\` and may be updated as a parameter.

## Residual connections and layer normalization

LayerNorm computes a mean and variance per token across the channel dimension, normalizes the representation to zero mean and unit variance, then applies a learnable scale $\\gamma$ and offset $\\beta$. It does not depend on batch statistics, so it suits variable-length sequences and single-sample inference without maintaining running statistics as BatchNorm does.

As a Transformer grows to dozens of layers, the activation scale drifts with depth and the variance can grow, while softmax inside attention is highly sensitive to input scale. When the scale runs out of control, a large learning rate diverges and a small one yields almost no update, and a configuration that works at shallow depth fails when layers are added.

Residual connections address gradient propagation. Backpropagation multiplies derivatives through all layers, and gradients in deep networks can decay or explode exponentially. A residual branch adds the sublayer output back to its input as \`x + sublayer(x)\`; the identity term has derivative 1 and provides a direct path for the gradient that does not shrink with depth.

Modern language models generally adopt the pre-norm layout: normalize first, then enter the sublayer, and add the residual to the sublayer output. Its gradient path is more stable than post-norm, and GPT-2 and later models adopted this layout.

\`\`\`python
import math
import torch
from torch import nn

class CausalSelfAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int, context_length: int):
        super().__init__()
        assert d_model % n_heads == 0
        self.n_heads = n_heads
        self.head_dim = d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model)
        self.proj = nn.Linear(d_model, d_model)
        self.register_buffer("mask", torch.tril(torch.ones(context_length, context_length, dtype=torch.bool)))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        batch, steps, channels = x.shape
        q, k, v = self.qkv(x).chunk(3, dim=-1)

        def split_heads(t):
            return t.view(batch, steps, self.n_heads, self.head_dim).transpose(1, 2)

        q, k, v = map(split_heads, (q, k, v))
        scores = q @ k.transpose(-2, -1) / math.sqrt(self.head_dim)
        scores = scores.masked_fill(~self.mask[:steps, :steps], float("-inf"))
        weights = torch.softmax(scores, dim=-1)
        out = weights @ v
        out = out.transpose(1, 2).contiguous().view(batch, steps, channels)
        return self.proj(out)

class Block(nn.Module):
    def __init__(self, d_model, n_heads, context_length, mlp_ratio=4):
        super().__init__()
        self.norm1 = nn.LayerNorm(d_model)
        self.attn = CausalSelfAttention(d_model, n_heads, context_length)
        self.norm2 = nn.LayerNorm(d_model)
        self.mlp = nn.Sequential(nn.Linear(d_model, mlp_ratio * d_model), nn.GELU(), nn.Linear(mlp_ratio * d_model, d_model))

    def forward(self, x):
        x = x + self.attn(self.norm1(x))
        return x + self.mlp(self.norm2(x))
\`\`\`

Every Block preserves the shape \`[B, T, d_model]\`; residual addition requires this structural invariant. The MLP applies a nonlinear transform to each token independently, while attention exchanges information across positions, so the two sublattices perform different computations.

## Assembling MiniGPT and its forward pass

\`token_embedding\` maps token ids to learned vectors, \`position_embedding\` provides a learned vector for each position, and \`head\` projects the final representation back to vocabulary size. Position embeddings are mandatory: self-attention is invariant to permutations of position, and without position information the model cannot distinguish "the cat ate the fish" from "the fish ate the cat".

\`\`\`python
class MiniGPT(nn.Module):
    def __init__(self, vocab_size, context_length, d_model=128, n_heads=4, n_layers=4):
        super().__init__()
        self.context_length = context_length
        self.token_embedding = nn.Embedding(vocab_size, d_model)
        self.position_embedding = nn.Embedding(context_length, d_model)
        self.blocks = nn.Sequential(*[Block(d_model, n_heads, context_length) for _ in range(n_layers)])
        self.norm = nn.LayerNorm(d_model)
        self.head = nn.Linear(d_model, vocab_size, bias=False)

    def forward(self, ids):
        _, steps = ids.shape
        if steps > self.context_length:
            raise ValueError("input exceeds context_length")
        positions = torch.arange(steps, device=ids.device)
        x = self.token_embedding(ids) + self.position_embedding(positions)
        return self.head(self.norm(self.blocks(x)))
\`\`\`

The \`forward\` method contains no softmax. During training \`CrossEntropyLoss\` applies \`log_softmax\` internally for better numerical behavior; softmax is called explicitly only when a probability distribution is required.

## Perturbation test for causality

The model is a deterministic function of its input. If the causal mask is correct, changing only the last token of a sequence must leave the logits at every earlier position unchanged. This test verifies the information-flow constraint more directly than a shape check.

\`\`\`python
if __name__ == "__main__":
    torch.manual_seed(42)
    model = MiniGPT(vocab_size=2000, context_length=128)
    ids = torch.randint(0, 2000, (2, 8))

    changed = ids.clone()
    changed[0, -1] = (changed[0, -1] + 1) % 2000

    model.eval()
    first = model(ids)
    second = model(changed)
    print("logits shape:", first.shape)
    print("earlier-position max difference:", (first[:, :-1] - second[:, :-1]).abs().max().item())
    print("parameters:", sum(p.numel() for p in model.parameters()))
\`\`\`

The output shape should be \`torch.Size([2, 8, 2000])\`, and the maximum difference over the first seven positions should be \`0.0\`, with float error around \`1e-7\` possible on some devices. If the difference is clearly above \`1e-6\`, training should not begin: check whether \`masked_fill\` runs before the softmax and whether the mask is sliced as \`[:steps, :steps]\`.

A falling loss on the training set does not prove the mask is correct. With the full text as input, the model can still lower the loss by relying on future tokens, so causality has to be demonstrated by the single-token perturbation above. The model at this point remains a base model that predicts the next token; an instruction-following assistant requires instruction tuning and preference alignment afterwards.
`;export{e as default};
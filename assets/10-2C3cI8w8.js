var e=`---
title: Autoregressive generation: decoding strategies and repeatable qualitative evaluation
date: 2026-09-02
category: ai-basics
summary: Autoregressive models predict one token at a time, decoding parameters only change how candidates are selected, and repeatable qualitative evaluation needs fixed inputs, recorded settings and every output kept.
tags: [model-pretraining, text-generation]
keywords: [autoregressive generation, temperature sampling, top-k sampling, top-p sampling, qualitative evaluation]
draft: false
---

Once training has converged, the checkpoint on disk and the tokenizer are the only assets generation needs. Turning logits into text is the job of the decoding loop; deciding whether that text is trustworthy is the job of an independent qualitative evaluation. Decoding parameters govern candidate selection, the evaluation procedure supplies comparable evidence, and together they define the model's behaviour at delivery.

## The link between the training objective and generation

A decoder-only language model learns exactly one objective during pretraining: given a prefix, produce a conditional probability distribution over the vocabulary for the next token. Nothing inside the model writes a whole passage at once. Every passage is assembled from repeated predictions, and the process of feeding each new token back into the input is autoregressive generation. The restriction follows from the architecture and the training objective rather than from an implementation choice. Training predicts the next token at every position, a causal mask ensures that position $t$ sees only positions before $t$, and generation necessarily uses the same conditional structure.

| Stage | Training | Generation |
|---|---|---|
| input | the full sequence | the existing prefix: prompt plus generated tokens |
| positions scored | all positions at once | only the logits at the last position |
| correct answer | available, the next token to the right | none, sampling follows a policy |
| weights | updated by backpropagation | frozen, forward passes only |

Two implementation constraints follow. When the input exceeds the training \`context_length\`, only the most recent \`context_length\` tokens are kept; earlier prefixes never appeared at those positions during training, so retaining them only adds computation. Every generated token requires a fresh forward pass over the full context, so longer sequences cost more per step, with the attention term growing quadratically in length. This is the direct motivation for inference optimisations such as the KV cache.

## The minimal generation loop

Expressed as a function, the procedure is: take the logits at the last position, select the next id under a policy, append it to the input, and repeat \`max_new_tokens\` times.

\`\`\`python
@torch.no_grad()
def generate(model, ids, max_new_tokens, temperature=1.0, top_k=None):
    model.eval()
    for _ in range(max_new_tokens):
        window = ids[:, -model.context_length:]
        logits = model(window)[:, -1, :]
        if temperature <= 0:
            raise ValueError("temperature must be greater than 0")
        logits = logits / temperature
        if top_k is not None:
            threshold = torch.topk(logits, min(top_k, logits.size(-1))).values[:, -1:]
            logits = logits.masked_fill(logits < threshold, float("-inf"))
        probabilities = torch.softmax(logits, dim=-1)
        next_id = torch.multinomial(probabilities, num_samples=1)
        ids = torch.cat([ids, next_id], dim=1)
    return ids
\`\`\`

Each iteration performs four steps: truncate the context window, read the last logits, apply the decoding policy, and sample and append. \`torch.multinomial\` draws a random sample according to the probability distribution; it does not perform arithmetic on ids. Before calling it, confirm that the model, the tokenizer and \`vocab_size\` come from the same experiment. Any mismatch renders the output uninterpretable. Sampling is stochastic, so the same prompt can produce different text across runs; evaluation therefore fixes the random seed and adds runs with further seeds.

## Risk control in decoding strategies

Temperature, top-k and top-p act only on the final step that selects a token from the distribution. They leave the weights unchanged, add no knowledge and raise no capability ceiling; their purpose is to place the system between two failure modes: repetition and rigidity under deterministic decoding, and divergence or garbled output under excessive sampling.

Temperature $T$ scales the logits before the softmax:

$$
P(x_t=i\\mid x_{<t}) = \\frac{\\exp(z_{t,i}/T)}{\\sum_j \\exp(z_{t,j}/T)}
$$

With $T<1$ the distribution becomes sharper: high-probability candidates are amplified and low-probability candidates are suppressed. With $T>1$ the distribution flattens, reducing mechanical repetition while amplifying long-tail noise. $T=0$ corresponds to deterministic maximisation, so a greedy implementation should call \`argmax\` directly; setting a temperature and then claiming greedy decoding is not equivalent.

Top-k keeps the k most probable candidates, renormalises and samples. An oversized k approaches no truncation, while a small k produces monotonous text. Top-p (nucleus sampling) keeps the smallest set of candidates whose cumulative probability reaches p. The set size adapts to the shape of the distribution: narrow distributions yield small sets, flat distributions yield large ones.

| Strategy | Mechanism | Risk controlled | Cost and caveat |
|---|---|---|---|
| Greedy | always take the most probable token | removes randomness, output is reproducible | most prone to repetition and rigidity |
| Temperature | divide logits by T, then normalise | $T<1$ suppresses low-probability candidates and divergence; $T>1$ flattens the distribution and reduces mechanical repetition | high T amplifies noise and output drifts |
| Top-k | keep the k most probable candidates, then sample | trims implausible candidates in the tail | small k is monotonous, large k barely truncates |
| Top-p | keep the smallest candidate set reaching cumulative probability p | candidate count adapts: fewer when the distribution is concentrated, more when it is flat | still interacts with temperature and does not replace other settings |

Two implementation details matter. Greedy decoding uses \`argmax\` and should not be described as greedy after a temperature has been applied. A top-p implementation sorts probabilities in descending order, computes the cumulative sum, masks candidates whose cumulative probability exceeds \`p\`, maps the result back to the original id order and always retains the highest-probability token so the result cannot be all negative infinity. A first experiment can implement greedy and top-k and treat top-p as an extension; the later script uses temperature with top-k.

## A repeatable qualitative evaluation procedure

Qualitative evaluation generates text on fixed prompts and has a person review each output against predefined labels. It complements quantitative signals such as loss and perplexity. Validation loss is an average over all tokens: a few badly predicted positions can be masked by many unremarkable ones. Loss does not say whether the output reads well, whether it repeats, or whether it reproduces training text verbatim. Loss indicates whether training is converging; generated samples indicate whether the model is usable.

An evaluation result is comparable only when it is repeatable. Fixed inputs, recorded parameters, every output retained and one shared labelling scheme are jointly required; omit any one and comparisons between training runs cease to hold. Fix 8 to 12 prompts in \`eval/prompts.jsonl\`: short Chinese, English, punctuation and digits, continuations within the corpus domain, and at least two held-out prompts absent from training. Outputs cannot be selected after the run on the basis of looking best.

\`\`\`python
from pathlib import Path
import torch
from tokenizers import Tokenizer
from src.model import MiniGPT

torch.manual_seed(42)
device = "cuda" if torch.cuda.is_available() else "cpu"
path = "runs/alice-bpe-v1/checkpoints/best-valid.pt"
checkpoint = torch.load(path, map_location=device, weights_only=True)
cfg = checkpoint["config"]["model"]
tokenizer = Tokenizer.from_file("artifacts/tokenizer.json")
model = MiniGPT(tokenizer.get_vocab_size(), **cfg).to(device)
model.load_state_dict(checkpoint["model_state"])

@torch.no_grad()
def generate(prompt, count=120, temperature=0.8, top_k=40):
    ids = torch.tensor([tokenizer.encode(prompt).ids], dtype=torch.long, device=device)
    model.eval()
    for _ in range(count):
        logits = model(ids[:, -model.context_length:])[:, -1] / temperature
        values, _ = torch.topk(logits, min(top_k, logits.size(-1)))
        logits[logits < values[:, -1:]] = float("-inf")
        ids = torch.cat([ids, torch.multinomial(torch.softmax(logits, -1), 1)], 1)
    return tokenizer.decode(ids[0].tolist())

for prompt in ["Alice was", "The Queen"]:
    print("PROMPT:", prompt)
    print(generate(prompt))
\`\`\`

Run \`python -m src.generate > reports/generation-raw.txt\` and inspect the file: two \`PROMPT:\` markers should appear, and every output stays. A \`FileNotFoundError\` means \`best-valid.pt\` has not been trained yet; a \`size mismatch\` means the tokenizer, configuration or checkpoint came from different experiments and cannot be mixed.

The record table has the following structure:

| checkpoint | prompt id | seed | parameters | output | human label |
|---|---|---|---|---|---|
| best-valid | zh-01 | 42 | temp=0.8, top_k=40 | saved verbatim | coherent / repetitive / garbled / suspected memorisation |

The same parameters and the same seed should reproduce the same output on identical hardware under identical reproducibility settings; at least 3 further seeds should be run to observe stability. Qualitative evaluation is not a strict benchmark, but it exposes problems that loss does not show.

## Diagnosing failures and setting boundaries

Decoding parameters are sampling controls and are not a quality repair mechanism. When output is poor, classify the failure first, then determine whether the cause lies in the model, the data or the sampling.

| Observation | Likely cause | Verification step |
|---|---|---|
| a short phrase repeats quickly | small data, undertrained model or excessive greed | compare checkpoints and temperatures |
| many \`<unk>\` tokens or garbled characters | tokenizer or encoding mismatch | decode ids, compare tokenizer hashes |
| verbatim match with training text | small-corpus memorisation, or the prompt itself is in training | confirm with search or hashing, report it honestly |
| wholly incoherent output | the model failed to learn, or data and labels are misaligned | recheck loss, shifted labels and id range |

Temperature is not a general fix: it changes the sampling distribution and cannot correct a faulty tokenizer, misaligned labels or a low-quality corpus. Suspected personal or restricted content cannot be disregarded because the model generated it; the response belongs to the data source and the cleaning record, and the corresponding paragraph must not be deleted from the report.

## Key points

- The conditional structure of autoregressive generation follows from the training objective; context is bounded by \`context_length\` and per-step cost grows with sequence length.
- Decoding parameters change only how a distribution maps to a token, not the model's capability ceiling.
- Repeatable qualitative evaluation requires fixed inputs, recorded parameters, every output retained and one shared labelling scheme.
- Poor output should be attributed before it is treated, and temperature is not a quality repair mechanism.
`;export{e as default};
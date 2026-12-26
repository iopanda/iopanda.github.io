var e=`---
title: Generation parameters: temperature, candidate truncation, and decoding policy
date: 2026-09-02
category: ai-basics
summary: An analysis of the decoding chain from logits to sampled token, showing how temperature, top-k and top-p reshape the distribution and where generation parameters stop being useful.
tags: [model-inference, generation-controls]
keywords: [temperature sampling, top-k, top-p, greedy decoding, stopping criteria]
draft: false
---

When the same question produces different wording on two occasions, neither the weights nor the code have changed; the difference comes from how the decoding step selects the next token from a probability distribution. Without explicit parameter control, results are not reproducible, and a model may keep generating without stopping. Generation parameters act only on decoding: they change how an output is selected, not the knowledge the model has learned.

Each step of generation performs three operations: score, normalise, and pick. The final decoder layer assigns every token in the vocabulary an unnormalised real value called a logit. Logits can be positive or negative and have no upper bound; they are determined by the model weights, which are frozen during inference and cannot be modified through an API. A softmax converts the logits into a probability distribution that sums to one. Higher-scoring tokens receive higher probability, but other tokens still keep non-zero probability, which is why a suboptimal candidate is occasionally chosen. The final operation selects one token, appends it to the text, and repeats the process for the next position until a stopping condition is satisfied.

## The chain from logits to token

| Stage | Content | Determined by |
|---|---|---|
| logits | raw unnormalised scores over the vocabulary | model weights, fixed by training and unavailable through the API |
| softmax → probability | scores compressed into a distribution summing to one | a mathematical transform, where temperature enters |
| sampling | selection of one token from the distribution | decoding parameters: greedy, sampling, top-k, top-p |

\`\`\`mermaid
flowchart LR
 A[score: vocab logits] --> B[normalise: softmax / temperature]
 B --> C[probability distribution]
 C --> D{pick a token}
 D -->|greedy| E[always the top probability]
 D -->|sampling| F[draw by probability]
 F --> G[top-k/top-p trim candidates first]
 E --> H[append, predict next]
 G --> H
 H -->|not finished| B
 H -->|EOS / max_new_tokens / stop| I[end]
\`\`\`

The flow shows that decoding parameters affect selection only; they do not alter the logits produced by the preceding layer. Tuning therefore cannot extend what the model knows. It can change how the model phrases this particular response, how deterministic the output is, and how long generation continues.

## Temperature as a scaling factor

Before sampling, each logit is divided by a temperature $T$ and passed through the softmax:

$$
p_i = \\frac{\\exp(z_i/T)}{\\sum_j \\exp(z_j/T)}
$$

At $T=1$ the distribution is unchanged and sampling follows the probabilities the model learned. For $T<1$, dividing by a factor smaller than one enlarges the gaps between scores, making the distribution sharper: high-probability tokens dominate, and output becomes more deterministic and conservative. For $T>1$ the gaps are compressed and the distribution flattens, so low-probability candidates gain a higher chance; output becomes more varied and more likely to drift. As $T$ approaches zero, almost all probability mass concentrates on the highest-scoring token, which is equivalent to greedy decoding.

Consider three candidates with logits 2.0, 1.0 and 0.0 at one step:

| T | logits divided by T | probabilities after softmax (descending) | effect |
|---|---|---|---|
| 0.5 | 4.0, 2.0, 0.0 | 0.867, 0.117, 0.016 | sharper, almost always the top candidate |
| 1.0 | 2.0, 1.0, 0.0 | 0.665, 0.245, 0.090 | the original distribution |
| 2.0 | 1.0, 0.5, 0.0 | 0.507, 0.307, 0.186 | flatter, the third candidate gains ground |

A lower temperature is not equivalent to greater accuracy. It makes the model more certain about the candidate it already prefers; if that preference is wrong, low temperature repeats the error with higher probability. Temperature takes effect only when \`do_sample=True\`. For stable output, greedy decoding or a low temperature with a fixed random seed is required.

## Candidate truncation: top-k and top-p

Temperature changes the shape of the distribution, while top-k and top-p trim the candidate list. Both zero out clearly implausible tokens before sampling, preventing randomness from promoting low-probability candidates into the output.

| Parameter | Mechanism | Candidate set | Risk |
|---|---|---|---|
| **top-k** | keep the k highest-probability tokens (for example 50), zero the rest and renormalise | a fixed number k | k must be chosen empirically: too small on a flat distribution removes reasonable candidates, too large on a sharp distribution admits candidates that should be excluded |
| **top-p** (nucleus sampling) | accumulate from the highest probability downward and keep the smallest set whose cumulative probability reaches p (for example 0.9) | size varies with the distribution | follows the distribution shape more closely, but still only trims and does not improve candidate quality |

For open-ended continuation with a long tail, top-p is usually more stable; when a class of low-probability tokens must be excluded strictly, top-k is more direct. The two are often combined with temperature. Frameworks differ in the order in which the three operations are applied; what they share is that all occur before sampling: reshape the distribution, trim candidates, then draw.

## Greedy decoding, random sampling, and stopping conditions

Greedy decoding takes the highest-probability token at every step, so the same prompt yields the same output on the same model. The cost is a tendency toward repetition, blandness and loops, with no way to undo a single-step choice. Random sampling draws according to probability, so low-probability candidates can be selected; output is more varied but may also drift, leave the topic or produce garbled text. Greedy decoding is not more correct, only more certain. When the model's most certain token is a factual error, greedy decoding writes that error into the output reliably.

| Parameter | Effect | Consequence if unset |
|---|---|---|
| \`max_new_tokens\` | hard cap on the number of new tokens; truncates on arrival | output may grow without bound, cost is uncontrolled and content can drift |
| \`stop\` (stop strings) | halts immediately when a specified string appears | fixed endings such as JSON closers and separators cannot be guaranteed |
| EOS | the model declares the answer complete | an ideal case, not a sufficient safeguard on its own |

Reaching \`max_new_tokens\` is a diagnostic signal rather than a failure. The cap should first be checked for being too small and the model for being stuck in a loop before a model defect is suspected. Uncontrolled generation may fail to emit EOS and continue indefinitely, so an online endpoint must set both a length cap and a stopping condition.

## Choosing parameters per task and running a comparison

No default configuration suits every task. Before choosing parameters, determine whether the task requires the most consistent correct answer each time or expects variation. The former should stay close to greedy decoding; the latter should retain moderate randomness.

| Scenario | Starting setting | Reason |
|---|---|---|
| Course question answering, information extraction | \`do_sample=False\` | highest reproducibility |
| Brainstorming | \`temperature=0.8, top_p=0.9\` | retains moderate diversity |
| Online endpoints | \`max_new_tokens\` and \`stop\` | control cost and drift |
| Translation, rewriting, code | \`temperature=0.2\` or \`do_sample=False\` | semantic accuracy takes priority |
| Customer support, factual question answering | \`do_sample=False\` | errors are costly, stability takes priority |
| Creative copy, stories | \`temperature=0.8~1.0, top_p=0.9\` | encourages variety of expression |

The table is only a starting point. Distributions learned by different models vary in sharpness, so the same parameters behave differently; after changing the model, the settings must be revalidated. A controlled comparison fixes the model, prompt and random seed, leaving parameters as the only variable:

\`\`\`python
cases = [
    {"name":"greedy", "do_sample":False},
    {"name":"creative", "do_sample":True, "temperature":0.8, "top_p":0.9},
]
for case in cases:
    torch.manual_seed(42)
    result = model.generate(ids, max_new_tokens=120, eos_token_id=tokenizer.eos_token_id, **{k:v for k,v in case.items() if k != "name"})
    print(case["name"], tokenizer.decode(result[0][ids.shape[1]:], skip_special_tokens=True))
\`\`\`

Run both settings over five fixed questions and record the outputs verbatim in \`reports/generation-controls.md\`, annotating factual accuracy, repetition, whether generation stopped on time, and format compliance. Repeated, mechanical output usually indicates excessive determinism; divergent, garbled output indicates excessive randomness. Parameter tuning seeks a balance between the two, and no universally optimal value exists.

## The limits of generation parameters

The candidate set is established by training. If every high-probability candidate contains a factual error, a grammatical problem or a hallucination, any sampling strategy merely chooses differently among those errors. Lowering temperature makes the model repeat the error with more certainty, while raising it picks another erroneous result at random. Generation parameters control determinism, diversity and length; they cannot add knowledge, correct facts or improve the quality of training data.

Quality problems therefore belong to other parts of the system. Factual accuracy depends on retrieval-augmented generation (RAG) or a stronger model; output style depends on fine-tuning and the system prompt; risk control depends on length caps and stopping conditions. Generation parameters express the results of those measures reliably, and do not substitute for them.
`;export{e as default};
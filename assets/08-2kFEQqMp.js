var e=`---
title: Language modeling as self-supervised next-token prediction
date: 2026-09-02
category: ai-basics
summary: Language modeling factorizes sequence probabilities into per-token conditionals and uses next-token prediction to unify scoring and generation.
tags: [language-modeling]
keywords: [language modeling, self-supervised learning, n-gram language model, perplexity, temperature sampling]
draft: false
---

Language modeling assigns a probability to a sequence of tokens. Given a vocabulary and a sequence $w_1 w_2 \\dots w_T$, the model computes the joint probability of the whole string and, at every position, the conditional distribution of the next token. Candidate reranking in a phone keyboard, sentence scoring in speech recognition and the pretraining of large language models all rest on this construction; they differ mainly in model size and data volume.

## The chain rule over sequence probabilities

The joint probability of a sequence factorizes by the chain rule:

$$
P(w_1 w_2 \\dots w_T) = \\prod_{t=1}^{T} P(w_t \\mid w_1 \\dots w_{t-1})
$$

The probability of the sentence is the product of each token's probability given its entire prefix. In practice, then, language modeling reduces to one operation: given the preceding text, predict a distribution over the next token. Decoder-only models optimize exactly this operation throughout pretraining.

The model returns a distribution rather than a single token because natural language is genuinely uncertain. After "I ate ___", both "an apple" and "my words" are possible, and there is no unique answer. The model assigns a probability to every token in the vocabulary, and decoding selects one of them to form text. This yields two uses: probabilities score how natural a sentence is, while the distribution supports sampling. Candidate ordering in input methods, sentence rescoring in speech recognition and candidate reranking in machine translation use the first; dialogue and continuation use the second.

## The origin of the self-supervised objective

Supervised learning handled tasks with explicit labels: classification, tagging and sentiment judgment. Open-ended text generation has no reference answers, so an infinite set of valid responses cannot be labelled one by one. Language modeling turns generation into prediction: any passage can be split into prefix and next-token pairs, with labels drawn from the data itself. This mechanism is self-supervised learning.

The objective did not begin with chat systems. In the 1970s and 1980s, Jelinek's group at IBM needed a prior probability $P(\\text{text})$ to rank candidate transcriptions produced by an acoustic model, and statistical language models together with perplexity entered engineering practice. Next-token prediction proved effective for three reasons:

| Property | Explanation |
|---|---|
| Labels are free | Any text yields prefix and next-token pairs, so data supply is not limited by human annotation |
| The task is hard | Accurate prediction requires grammar, facts, logic, style and world knowledge |
| One objective, two uses | The same distribution scores text and supports sampling |

Understanding and generation were thus joined by a single training objective, allowing models to scale along parameters, data and compute.

## Three generations of language models

First-generation statistical models used n-grams and the Markov assumption: the next token depends only on the previous $n-1$ tokens, with conditional probabilities estimated from corpus counts:

$$
P(w_t \\mid w_{t-n+1} \\dots w_{t-1}) \\approx \\frac{\\text{count}(w_{t-n+1} \\dots w_t)}{\\text{count}(w_{t-n+1} \\dots w_{t-1})}
$$

The method is simple and interpretable, but combinatorial explosion and data sparsity follow immediately: most high-order n-grams never appear, a zero count forces a zero probability, and add-one smoothing and backoff become necessary. Increasing $n$ grows the parameter count exponentially while the effective context remains short.

In 2003, Bengio and colleagues replaced the frequency table with embeddings and a neural network in A Neural Probabilistic Language Model. Similar contexts map to nearby vectors, so unseen phrases receive reasonable probabilities from representational similarity; sparsity eases and semantically structured word vectors emerge. The third generation moved sequence modeling to the Transformer. The GPT line showed that with sufficient parameters and data, next-token prediction yields translation, question answering and code generation. Parameter counts moved from hundreds of millions to trillions, and pretraining corpora from tens of gigabytes to more than ten trillion tokens.

| Generation | Context modeling | Strength | Limit |
|---|---|---|---|
| n-gram | previous n−1 tokens | simple, fast, interpretable | sparse data, very short context |
| Neural language model | distributed representations and recurrence | better generalization, semantic word vectors | serial computation, long-range decay |
| Transformer language model | attention over the full context | parallel training, long-range dependencies, scalability | high compute and data cost |

## Training, perplexity and decoding

The training objective is cross-entropy, equivalent to negative log-likelihood. At each position the model outputs a distribution over the vocabulary and the next corpus token is the target; higher probability on the correct token means lower loss, and backpropagation updates the parameters. Training normally uses teacher forcing: the input is the true prefix rather than the model's previous output, which prevents errors from accumulating and destabilizing optimization.

Perplexity follows from the mean cross-entropy:

$$
\\mathrm{PPL}=\\exp\\!\\left(-\\frac{1}{T}\\sum_{t=1}^{T}\\log P(w_t\\mid w_1\\dots w_{t-1})\\right)
$$

Its intuitive reading is the average number of candidates the model must distinguish at each position; a lower value means more confident prediction and a closer match to the corpus distribution. A perplexity of 20 means the model is effectively choosing among twenty equally likely tokens. The metric measures only how well the model fits the corpus, not downstream task performance; factual accuracy and instruction following still require task-level evaluation.

Decoding parameters shape the output. Temperature scales the logits before normalization: higher values flatten the distribution and make output more random, lower values sharpen it and make output more conservative. Top-k restricts candidates to the k most probable tokens. Top-p (nucleus) selects the smallest candidate set whose cumulative probability reaches p. Greedy decoding takes the most probable token at every step and is the most prone to repetition, while excessive sampling tends to drift from the topic. Factual and structured tasks usually use lower temperatures, open-ended generation higher ones, with top-k and top-p tuned alongside.

## Causal and masked pretraining

GPT and BERT differ in which part of the context attention can see. Causal language modeling attends only to the left prefix and predicts the next token; masked language modeling hides tokens and recovers them from both sides.

| Dimension | Causal LM (GPT) | Masked LM (BERT) |
|---|---|---|
| Task | left context only, predict next token | mask tokens, recover from both sides |
| Direction | unidirectional, autoregressive | bidirectional |
| Strengths | generation | understanding, classification, retrieval, extraction |
| Examples | GPT, Llama, Claude | BERT, RoBERTa |

Autoregressive generation requires causality: if token five could see token six, the training and inference loop would be meaningless. Mainstream dialogue models therefore use decoder-only architectures, while BERT-style bidirectional pretraining serves mainly as a representation engine for discrimination tasks. Both are variants of language modeling in the broad sense, and both build prediction supervision from the contextual structure of text itself.

## Sources of capability and structural limits

Next-token prediction looks simple but demands broad coverage. Completing "he pushed the door open and ___" requires understanding the door's motion, the character's reaction and where the scene is heading, so grammar, facts, reasoning and style all enter the parameters. Karpathy, in Intro to Large Language Models, describes training as compression of internet text and ties compression ability closely to intelligence; capability is not added on top but emerges as a by-product of regularities entering the parameters.

The boundary follows from the same objective: training optimizes the likelihood of the language distribution, not factual truth. The model has no built-in fact checker, so it may produce coherent but incorrect content, repeat itself in long outputs and give uncertain answers to unseen questions. Production systems compensate with retrieval for external facts, tool calls for live information, and evaluation plus human review. Treating the model as a generative system with a strong semantic prior fits its training objective better than treating it as a general reasoner.
`;export{e as default};
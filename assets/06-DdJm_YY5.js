var e=`---
title: Vocabulary design and BPE training for pretraining tokenizers
date: 2026-09-02
category: ai-basics
summary: Why the tokenizer is part of the model's parameter layout, how character, word and subword schemes trade off, what special tokens signal, and how to train BPE on the training split.
tags: [model-pretraining, tokenization]
keywords: [tokenizer, BPE, vocabulary, byte-level encoding, special tokens]
draft: false
---

A model file, its configuration and its tokenizer usually sit in the same directory, and \`tokenizer.json\` is rarely read line by line. Yet if that file is missing or its version does not match, nothing else works. The integer id a tokenizer produces for "of" means "of" only in one vocabulary; in another it may denote part of a word, while the weights still interpret the id according to the vocabulary they were trained with.

A tokenizer splits text into tokens, maps them to integer ids, and supports decoding back to text. Its central artefact is the vocabulary, a bidirectional table between ids and text pieces. Vocabulary size sets the number of rows in the embedding table and the width of the output layer, so the tokenizer choice shapes the model's structure and parameter count.

## What the tokenizer and vocabulary do

A language model does not process strings. Text is first converted into an id sequence, then looked up in an embedding table to obtain vectors. The weights were trained against one specific vocabulary, and each row of the embedding matrix carries the meaning of one token. The vocabulary is therefore closer to part of the parameter layout than to a standalone preprocessing dictionary.

Loading the same weights with a different tokenizer shifts the meaning of every id. The model raises no error; it produces fluent text whose meaning drifts. The engineering conclusion is that the tokenizer file is versioned and published with the weights, and training and inference use exactly the same file.

## Character, word and subword schemes

Character-level tokenisation reduces text to single characters or bytes; word-level tokenisation splits on whitespace and punctuation; subword tokenisation lets statistics decide the boundaries, keeping frequent words whole while breaking rare ones into smaller common pieces.

| Scheme | Strengths | Limits |
|---|---|---|
| character | simple to implement and small vocabulary; byte-level tokenisation has no unknown tokens | little information per token, long sequences, slower training and inference |
| word | intuitive split and short sequences | huge vocabulary that never covers everything, many unknown words; each inflected form costs its own parameters |
| BPE/Unigram subword | mainstream approach, balances vocabulary size and sequence length, unseen words are assembled from pieces | training and checks are more involved, and the vocabulary size still needs experiments |

The cost of a character scheme is sequence length. Longer sequences raise attention cost and training time, and the model has less room inside a fixed context to capture long-range patterns. The cost of a word scheme is coverage: natural-language vocabulary is effectively unbounded, so even a large vocabulary meets unknown words, which collapse into \`<unk>\` and lose information.

Subwords balance the two: a frequent word takes one token, a rare word is split into pieces, and unknown tokens become rare. The remaining trade-off is vocabulary size. A larger vocabulary shortens sequences but enlarges the embedding and output layers; a smaller vocabulary saves parameters while lengthening sequences.

Real systems give reference points. GPT-2 uses a 50,257-token vocabulary, and Llama 3 uses a 128K vocabulary. Recent models have moved toward larger vocabularies to shorten sequences and improve multilingual coverage, at the price of more parameters in the embedding and output layers. A teaching experiment can start at 2,000 tokens, verify the whole chain, and scale up later.

## What special tokens signal

A vocabulary holds ordinary tokens and special tokens. Special tokens are not natural-language fragments; they are protocol signals between training and inference. Their ids must be fixed and written into configuration before training starts, otherwise batch packing and loss computation drift out of alignment.

| Special token | Role |
|---|---|
| \`<pad>\` | pads sequences of different lengths in a batch to a common length |
| \`<bos>\` | marks the start of a sequence for conditioned generation |
| \`<eos>\` | marks the end of a sequence and becomes the final next-token target during training |
| \`<unk>\` | fallback for inputs outside the vocabulary |

Without \`<eos>\`, the model cannot learn where text ends. If the \`<pad>\` id changes, the loss mask covers the wrong positions. This interface is fixed before training begins rather than adjusted after a training anomaly appears.

## Training BPE on the training split only

BPE starts from characters or bytes and repeatedly merges the most frequent adjacent pair until the vocabulary reaches its target size.

The vocabulary must be built from the training split alone. Once validation or test text contributes to vocabulary statistics, the model has already been exposed to the shape of the evaluation distribution, which is information leakage. Hence \`BpeTrainer\` receives only \`data/processed/train.txt\`.

Put the script in \`src/train_tokenizer.py\`:

\`\`\`python
# Core imports and path configuration
from tokenizers import Tokenizer, models, trainers, pre_tokenizers, decoders

INPUT = "data/processed/train.txt"
OUTPUT = "artifacts/tokenizer.json"

# BPE model; unknown words fall back to <unk>
tokenizer = Tokenizer(models.BPE(unk_token="<unk>"))

# ByteLevel pre-tokenizer and decoder must come as a pair: one turns spaces into
# printable symbols such as Ġ, the other restores them on decode; without both, decode fails
tokenizer.pre_tokenizer = pre_tokenizers.ByteLevel()
tokenizer.decoder = decoders.ByteLevel()

trainer = trainers.BpeTrainer(vocab_size=2000, special_tokens=["<pad>", "<bos>", "<eos>", "<unk>"])

# Feed the training split only
tokenizer.train([INPUT], trainer)
tokenizer.save(OUTPUT)
print("vocab_size=", tokenizer.get_vocab_size())
\`\`\`

After running, check the file and the special-token ids:

\`\`\`bash
python src/train_tokenizer.py
python -c "from tokenizers import Tokenizer; t=Tokenizer.from_file('artifacts/tokenizer.json'); print(t.get_vocab_size()); print({x:t.token_to_id(x) for x in ['<pad>','<bos>','<eos>','<unk>']})"
\`\`\`

The vocabulary size should be close to 2,000, though it need not be exactly that number, and all four special tokens should carry non-negative integer ids. If the file is absent, confirm the command ran from the project root rather than from some other working directory of the editor.

Once trained, reload from the file and run a round-trip check, confirming the next stage uses the same artefact:

\`\`\`python
from tokenizers import Tokenizer

loaded = Tokenizer.from_file("artifacts/tokenizer.json")
sample = "Database database: v1.0"
encoding = loaded.encode(sample)

print(encoding.tokens)
print(encoding.ids)
print(loaded.decode(encoding.ids))

assert max(encoding.ids) < loaded.get_vocab_size()
\`\`\`

The final assertion keeps every id inside the vocabulary, without which a later embedding lookup would index out of range. ByteLevel is byte-level pre-tokenisation: it can represent any Unicode character, at the cost of space displaying differently, since \`Ġ\` stands for a space. Acceptance checks encode/decode consistency and token statistics rather than expecting token strings to look like ordinary words.

## Evaluating vocabulary size

Vocabulary size is not a matter of taste. Three computable measures are enough to compare two candidate vocabularies:

| Measure | How to compute | What it does not show |
|---|---|---|
| total tokens on validation text | encode \`valid.txt\` and count | fewer tokens do not mean higher quality |
| \`<unk>\` rate | unknown ids divided by all ids | a low rate does not mean sensible segmentation |
| round-trip consistency | inspect \`decode(encode(text))\` by hand | it cannot replace evaluation of training quality |

Under one BPE configuration, an unusually high \`<unk>\` rate usually points to a configuration or corpus-encoding bug rather than an undersized vocabulary. When comparing vocabularies, record token counts on the same validation set, segmentation of representative Chinese, English, numeric and punctuation samples, and training resource cost. A bigger vocabulary shortens sequences and enlarges the embedding and output layers, a trade-off that often works against small datasets.

The tokenizer, the token ids in the \`.pt\` files, the model weights and the generation script form one matched set. Changing any one of them requires rechecking the other three.

## Key points

- The vocabulary is not a replaceable preprocessing dictionary; its ids bind to the embedding weights, so the tokenizer file is versioned with the weights.
- Character, word and subword schemes trade sequence length, coverage and implementation complexity; subwords are the current mainstream compromise.
- Special-token ids belong to the training protocol and are fixed in configuration before training begins.
- BPE is built from the training split only, and its usability is confirmed by reloading the saved file, round-trip decoding and assertions.
`;export{e as default};
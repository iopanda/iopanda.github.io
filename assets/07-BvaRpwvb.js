var e=`---
title: The pretraining data pipeline: from raw text to fixed-shape batches
date: 2026-09-02
category: ai-basics
summary: A data pipeline encodes raw text into fixed-length token windows and builds input-label pairs shifted by one position for next-token prediction; Dataset defines samples while DataLoader batches and orders them.
tags: [model-pretraining, data-pipeline]
keywords: [data pipeline, next-token prediction, context window, label shifting, data loader]
draft: false
---

The tokenizer fixes a stable mapping between text and integer ids, but the model consumes neither strings nor integer streams. Its input consists of tensors with a fixed shape, delivered in batches. A data pipeline is the complete procedure that turns raw text into shaped batches, and it is the only interface between the corpus and the model. Index, shape or label errors do not raise visible exceptions; they only make the loss curve impossible to interpret, so pipeline correctness takes precedence over most training choices.

## Batching and the fixed-window constraint

A gradient computed from a single sample reflects the noise of one window, so its direction fluctuates noticeably. Averaging over a batch lowers variance and moves the update closer to the population gradient. The hardware argument is equally direct: GPU throughput comes from parallel computation, and processing 1,000 tokens costs far less than 1,000 times processing one token. A sufficient batch size is what makes training cost manageable.

Larger batches are not free. Memory grows linearly with batch size, and each epoch contains fewer parameter updates, so a fixed corpus supports fewer optimization steps. The settings \`batch_size=16\` and \`context_length=128\` form the budget of the teaching experiment; changing either should be recorded together with the change in memory use and update count.

Documents differ in length, while token embeddings and attention layers assume a fixed context. The corpus therefore has to be cut into equal-length windows. The configuration value \`context_length\` is the window width, and every window carries \`T\` input positions. For context length \`T\` and batch size \`B\`, the training objective minimizes

$$
L = -\\frac{1}{BT}\\sum_{b=1}^{B}\\sum_{t=1}^{T}\\log p_\\theta(x_{b,t+1}\\mid x_{b,\\le t})
$$

where $p_\\theta$ is the distribution the model assigns to the next token at position $t$. The index offset in this expression is exactly the label relation constructed below.

## Constructing the shifted input and label

Consider the token sequence \`[14, 38, 9, 21, 7]\` with context length \`T=4\`. The task is to predict the next token from the prefix, so the same sequence becomes two tensors offset by one position:

| Name | Contents | Model task |
|---|---|---|
| \`x\`, input | \`[14, 38, 9, 21]\` | tokens already seen |
| \`y\`, label | \`[38, 9, 21, 7]\` | the next token at each position |

The label at position \`i\` is the token the model should predict after reading \`x[0..i]\`, namely \`x[i+1]\`. One slice expresses the relation: \`x, y = chunk[:-1], chunk[1:]\`. If the label were identical to the input, the model could drive the loss close to zero by learning the identity map. That solution has no extrapolation capability and fails at the first unseen prefix. A label one step later forces the model to learn conditional prediction.

The model emits unnormalized scores over the vocabulary at every position, and cross entropy applies \`log_softmax\` before comparing them position by position, so \`x\` and \`y\` must have exactly the same shape. When the corpus contains several independent documents, insert \`<eos>\` between them so the model can distinguish document boundaries. Train, validation and test must be encoded separately, always with the same tokenizer.

## Saving and inspecting token files

The simple route encodes each split into a one-dimensional \`.pt\` file:

\`\`\`text
data/
  processed/train.txt
  tokenized/train.pt
  tokenized/valid.pt
artifacts/tokenizer.json
src/data.py
\`\`\`

The point of the encoding step is to store an integer tensor rather than Python strings or lists. After \`torch.load\`, the result is a sliceable \`torch.Tensor\`; the Dataset then slices tensors and avoids runtime conversion.

\`\`\`python
from pathlib import Path
import torch
from tokenizers import Tokenizer

tokenizer = Tokenizer.from_file("artifacts/tokenizer.json")
eos_id = tokenizer.token_to_id("<eos>")

def encode_file(source: str, target: str) -> None:
    text = Path(source).read_text(encoding="utf-8")
    ids = tokenizer.encode(text).ids + [eos_id]
    torch.save(torch.tensor(ids, dtype=torch.long), target)

encode_file("data/processed/train.txt", "data/tokenized/train.pt")
\`\`\`

\`torch.long\` is required: both the embedding layer and \`cross_entropy\` expect integer class indices, and floating-point ids raise a dtype error on the first forward pass. After encoding, print the token count and the first twenty ids, then decode a few ids back to text to confirm that the text-to-id-to-text round trip has not drifted.

## Dividing responsibilities between Dataset and DataLoader

The two layers must be separated, otherwise changing any training parameter also changes the sample definition:

| Component | Responsibility | Not responsible for |
|---|---|---|
| \`Dataset\` | \`__len__\` reports the sample count; \`__getitem__\` slices \`(x, y)\` for an index | shuffling, batching, parallel loading |
| \`DataLoader\` | groups samples by \`batch_size\`, orders them by \`shuffle\`, prefetches with workers | sample structure, how windows are cut |

\`__len__\` returns \`len(ids) - context_length\`, the number of possible window starts in the token stream; overlapping windows are normal and necessary. \`__getitem__\` slices \`context_length + 1\` tokens from an index and performs the shift with two slices.

\`\`\`python
from pathlib import Path
import torch
from tokenizers import Tokenizer
from torch.utils.data import Dataset, DataLoader

class NextTokenDataset(Dataset):
    def __init__(self, token_ids: torch.Tensor, context_length: int):
        if token_ids.dtype != torch.long:
            raise TypeError("token ids must be torch.long")
        if len(token_ids) <= context_length:
            raise ValueError("token count must exceed context_length")
        self.ids = token_ids
        self.context_length = context_length

    def __len__(self):
        return len(self.ids) - self.context_length

    def __getitem__(self, index):
        chunk = self.ids[index:index + self.context_length + 1]
        return chunk[:-1], chunk[1:]

def encode_split(split: str, tokenizer_path="artifacts/tokenizer.json"):
    tokenizer = Tokenizer.from_file(tokenizer_path)
    text = Path(f"data/processed/{split}.txt").read_text(encoding="utf-8")
    eos_id = tokenizer.token_to_id("<eos>")
    ids = tokenizer.encode(text).ids + [eos_id]
    output = Path(f"data/tokenized/{split}.pt")
    output.parent.mkdir(parents=True, exist_ok=True)
    torch.save(torch.tensor(ids, dtype=torch.long), output)
    print(split, "tokens=", len(ids), "saved=", output)

if __name__ == "__main__":
    encode_split("train")
    encode_split("valid")
    train_ids = torch.load("data/tokenized/train.pt", weights_only=True)
    loader = DataLoader(NextTokenDataset(train_ids, 128), batch_size=16, shuffle=True, drop_last=True)
    x, y = next(iter(loader))
    print("x", x.shape, x.dtype, "y", y.shape, y.dtype)
\`\`\`

Run \`python src/data.py\` from the project root; the expected output lists the token counts for train and valid followed by \`torch.Size([16, 128])\`.

\`shuffle=True\` shuffles the order in which windows are handed out; it never re-splits train, validation and test. Splitting belongs to the step before encoding, and conflating the two leaks the validation set. Adjacent windows may still come from the same document, a known property of random-window sampling that is acceptable at this scale. \`drop_last=True\` guarantees every batch has the exact shape \`[16, 128]\` and discards the final partial batch; the validation loader usually sets \`shuffle=False\` so each evaluation sees the same windows and validation loss stays comparable. Equal-length windows need no padding or attention mask; padding appears only for variable-length samples, and the loss must then ignore padded positions.

## Checks before training

Starting training immediately mixes data errors with model errors. Three checks should pass first:

- \`x.min() >= 0\` and \`x.max() < vocab_size\`, or the embedding lookup runs out of bounds;
- \`x.shape == y.shape == (batch_size, context_length)\`, or logits and labels cannot align;
- decode several windows and confirm the absence of mojibake, repeated blocks or validation text.

| Symptom | Check first | Usual cause |
|---|---|---|
| \`token count must exceed context_length\` | print the token count | corpus too small or window too long; lower \`context_length\` and record it |
| \`x.max()\` at or above vocabulary size | check encoding and vocabulary | stale tokenizer, or ids never remapped |
| mojibake in decoded text | inspect the raw text | encoding and decoding paths disagree, or the file is not UTF-8 |
| final batch has the wrong shape | check loader arguments | \`drop_last=True\` missing |

When the total token count is small, \`context_length=128\` may leave too few windows. That is a signal of insufficient data; duplicating one line of text is not a remedy. Lower the context length, finish the experiment, and record the limitation.

A causal language model does not prevent access to the future by deleting future tokens in the Dataset. \`y\` contains the answer by design, and the causal mask inside the model is what blocks peeking. The pipeline supplies correct samples; leakage prevention belongs to the architecture.
`;export{e as default};
var e=`---
title: Splitting and mixing ratios in pretraining data
date: 2026-09-02
category: ai-basics
summary: Why train, validation and test have distinct roles, how test-set isolation and document-level splitting prevent leakage, and how source mixing ratios are chosen.
tags: [model-pretraining, dataset-splits]
keywords: [dataset splits, test set contamination, data leakage, data mixture, oversampling]
draft: false
---

A cleaned corpus still needs destinations: one part updates the weights, one part supports decisions during development, and the last part is held back for final evaluation. A dataset split operates on documents or paragraphs and yields three disjoint subsets. The split is necessary because pretraining aims at the regularities of language rather than at the corpus; a training loss approaching zero says nothing about generalisation, and evaluation has to rely on text the model has never seen.

Beyond splitting, the data mixture determines the proportions in which web text, books, code and multilingual text enter the training stream. Splitting decides which text serves which purpose, and mixing decides how sources are combined; together they shape both the training signal and the credibility of the evaluation.

## Roles of the three datasets

| Set | Who looks at it | Purpose | What may change because of it |
|---|---|---|---|
| train | the optimiser | update weights, lower the loss | the weights themselves |
| valid | developers, repeatedly | choose hyperparameters, decide when to stop, compare architectures | learning rate, depth, context length, mixing ratio |
| test | once, at the final stage | final evidence on entirely new data | nothing |

These boundaries should be fixed in the project configuration from the outset. Validation supports process decisions while the test set provides final evidence; this division underpins every later evaluation claim.

## Test-set isolation

The test set exists to be an unbiased sample of unseen data, and its estimate of generalisation holds only if it has never influenced a decision. If a high test loss prompts a lower learning rate, followed by another measurement and another adjustment, each cycle of reading a value and changing a decision writes test-set information into model selection. After a few rounds the test set effectively serves as a validation set: the model was selected on it, the reported score is high, and it drops as soon as genuinely new data arrives.

This loss of impartiality is, strictly speaking, test set overfitting. In evaluation contexts, test set contamination usually means evaluation items entering the training data, for example benchmark questions harvested by a training crawler; both cases make scores uninterpretable. Either way the remedy is the same: once the test set has shaped a decision, demote it to validation and isolate a fresh test set that nobody has inspected.

The rule can be reduced to one sentence: run the test set once, after tuning is complete. Training corresponds to a workbook, validation to a weekly quiz that can be reviewed and corrected, and the test to a final examination graded afterwards. Revising against the final paper destroys the meaning of the score.

## Document-level splitting and two kinds of leakage

Tabular data tolerates a random row split of 90/10; text does not have the same exchangeability. Adjacent paragraphs of one article share topic and vocabulary, so a random allocation into train and valid turns validation into a memory test: remembering the previous paragraph is enough to "predict" the next. The unit of splitting is therefore the document or chapter, never the token or the sentence. When the corpus is one long book, use non-overlapping contiguous ranges and state the limitation in the report: a single book has a uniform style, and the validation set may still resemble the training set closely.

\`\`\`mermaid
flowchart LR
    A[cleaned corpus] --> B[shuffle documents]
    B --> C[90% train]
    B --> D[5% valid]
    B --> E[5% test]
    C --> F[update weights]
    D --> G[tune repeatedly]
    E --> H[evaluate once, at the end]
\`\`\`

Content leakage and temporal leakage require separate safeguards. Content leakage occurs when the index sets are disjoint but the text is not: the same article may appear in two sets as a repost or a rewrite. After splitting, normalise every document and compute its digest, then confirm that the digest sets of any two splits are disjoint. Checking only that line numbers do not overlap proves index exclusivity, nothing more.

Temporal leakage is subtler. When sources carry timestamps, such as news dates, forum posts or commit times, placing later data in the training set and earlier data in the validation set is equivalent to letting the model see the future, so the measurement reflects recall rather than forecasting. Split by time instead: earlier data for training, later data for validation and test. Benchmark contamination, the well-known case in which evaluation questions end up in the training crawl, is another documented reason public leaderboard scores diverge from real-world experience.

## The mixing ratio as a hyperparameter

Mixing combines sources at explicit ratios. General web text, books, code, mathematics and multilingual data are merged into a training stream, and each source is sampled for a set number of passes. Concatenating by raw size fails because real sources are extremely unbalanced: web crawls are measured in terabytes, while code and high-quality books occupy gigabytes. Concatenate and sample uniformly, and nearly every batch is web text.

Suppose source A holds 900 GB of web text and source B holds 10 GB of code. Uniform sampling yields roughly one code token in every 91. For the model to acquire 10% code capability, the code source must be oversampled and the web source downweighted.

| Source | Share of raw bytes | Target mix | Method |
|---|---|---|---|
| general Chinese text | about 95% | 70% | downsample |
| code | about 4% | 20% | oversample, repeat |
| instruction-formatted text | about 1% | 10% | oversample, repeat |

Industry practice offers reference points. The Pile (EleutherAI, 2020) spans 825 GiB across 22 subsets and was among the first corpora to publish each subset's ratio together with its provenance. Llama 3 (Meta, 2024) settled near 50% general knowledge, 25% mathematics and reasoning, 17% code and 8% multilingual tokens; the ratio was not derived from source size but set by classifying web data with a knowledge classifier and running scaling-law experiments on small models.

Validation and test sets should not be topped up to match the training mix. The training mix decides what is fed in, while validation and test decide what is examined, and they should represent the intended use case. If the model is meant to continue Chinese product manuals, the validation set needs independent Chinese manuals rather than short English sentences drawn from the training ratio. Mixing adjusts sampling ratios; licences and cleaning records remain attached to each source.

## Reproducible splits and verification

The script shuffles documents with a fixed seed and then cuts three disjoint lists. The code below goes into \`src/split_data.py\` and assumes that each line of \`data/processed/documents.txt\` from the previous stage is a complete paragraph:

\`\`\`python
import random
from hashlib import sha256
from pathlib import Path

seed = 42
documents = [line for line in Path("data/processed/documents.txt").read_text(encoding="utf-8").splitlines() if line]
rng = random.Random(seed)
rng.shuffle(documents)

total = len(documents)
train_end = int(total * 0.90)
valid_end = train_end + int(total * 0.05)
splits = {
    "train": documents[:train_end],
    "valid": documents[train_end:valid_end],
    "test": documents[valid_end:],
}
for name, rows in splits.items():
    output = Path(f"data/processed/{name}.txt")
    output.write_text("\\n".join(rows) + "\\n", encoding="utf-8")
    digest = sha256(output.read_bytes()).hexdigest()
    print(name, len(rows), digest)
\`\`\`

Run the script and check whether the three files share any lines:

\`\`\`bash
python src/split_data.py
python -c "from pathlib import Path; a=set(Path('data/processed/train.txt').read_text().splitlines()); b=set(Path('data/processed/valid.txt').read_text().splitlines()); c=set(Path('data/processed/test.txt').read_text().splitlines()); print(len(a & b), len(a & c), len(b & c))"
\`\`\`

The last line should read \`0 0 0\`. Record the counts and digests in \`reports/split-report.md\`; rerunning the script should reproduce identical digests. If not, check that the seed is fixed and the inputs were not edited by hand. This check proves only that the indices do not overlap; duplicated text still needs the cross-split digest check.

Once fixed, the split should not change unless a genuine error is found. When scores disappoint, examine the model and the data before touching the test set that was supposed to remain untouched.

## Key points

- The training set updates weights, the validation set supports repeated decisions and the test set provides one final piece of evidence; the roles are not interchangeable.
- A test set used for tuning loses its impartiality and must be demoted to validation while a fresh, untouched test set is isolated.
- Text is split by document, with duplicate content and time ordering handled as separate leakage risks.
- Multi-source corpora are combined at explicit ratios determined by experiment, and validation or test data is not adjusted to match the training ratio.
`;export{e as default};
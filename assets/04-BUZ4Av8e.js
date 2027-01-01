var e=`---
title: Cleaning and exact deduplication of pretraining corpora
date: 2026-09-02
category: ai-basics
summary: How pretraining corpus cleaning is defined, why raw files stay read-only, what exact deduplication can and cannot catch, and how audits keep each run reproducible.
tags: [model-pretraining, data-cleaning]
keywords: [data cleaning, exact deduplication, immutable pipeline, verbatim memorisation, data leakage]
draft: false
---

Data cleaning applies deletion and normalisation to raw text in order to remove content that would damage training or violate a constraint, while preserving as much of the signal language modelling needs as possible. The output is processed data. Those texts must still pass through splitting and encoding before they become the training data the model actually reads. Reports and configuration files need to keep these three stages distinct, or no one can tell which version of "the data" a number refers to.

A language model derives its knowledge from statistical regularities in text. Mojibake, HTML residue and template navigation therefore get learned as if they were language, and texts that appear many times consume a large share of the training budget. The criterion for a cleaning rule is whether the deletion is explainable and its cost measurable, not whether the text looks tidy. The sections below cover the goal, pipeline discipline, deduplication limits, a minimal implementation and the audit that closes the loop.

## The goal and boundary of cleaning

The problems worth handling fall into five broad classes:

| Problem | Example | Cost if ignored |
|---|---|---|
| Encoding and whitespace chaos | BOM, \`\\r\\n\`, invisible control characters | false paragraph boundaries and broken characters that disturb tokenisation |
| Non-linguistic residue | HTML tags, navigation text, mojibake | the model learns a web template instead of language |
| Abnormal lengths | blank lines, half sentences, a whole book | skewed length distribution, unstable training, semantically incomplete samples |
| Duplicated content | the same text collected repeatedly from many sources | wasted steps and verbatim recall |
| Private or confidential material | identity numbers, keys, internal documents | the model may reproduce it, with compliance and safety consequences |

When cleaning is skipped, the damage rarely shows up at once. It appears later as verbatim recall driven by duplicates, inflated validation scores and weaker downstream generalisation. An audit of the C4 corpus found that a 61-word English sentence occurred more than sixty thousand times, and that models trained without deduplication produced verbatim copies of training text in over 1% of unprimed outputs. Once training ends, this contamination is written into the weights, and the origin of a behaviour can no longer be separated from language learning.

Cleaning always costs some information, so a sound rule aims at explainable deletion rather than maximum deletion. Every rule should answer three questions: what is removed, on what grounds, and how much was removed by mistake. Those three items also become fields in the audit report.

## Immutable pipelines and raw data

An immutable pipeline is a set of engineering rules. Raw files are read-only and are never edited by hand. The cleaning script behaves as a pure function: it reads the original, transforms it and writes a new file. Every run produces its own statistics.

The discipline is strict because cleaning consists of decisions about what to delete, and those decisions are always questioned later: which rule, which threshold, how much was removed. Editing the original by hand leaves no record, so the rule is lost and the result cannot be reproduced. The subtler risk is irreversibility. After a manual edit the original evidence is gone, and a looser rule can no longer be rerun for comparison.

The directory layout maps onto three responsibilities. \`raw/\` stores the originals and serves as evidence. The script reads from it and writes to \`processed/\`, which is the product. The report records each run and serves as the audit trail. Changing a threshold means editing the script and rerunning it; the raw file stays untouched.

\`\`\`text
read UTF-8 text → normalise newlines and whitespace → drop blank lines and control characters
→ filter by length → exact deduplication → write processed text and statistics
\`\`\`

## The reach and limits of exact deduplication

Exact deduplication computes a SHA-256 digest over normalised text and drops every sample whose digest has already appeared. The criterion is byte-for-byte identity after normalisation, independent of semantic similarity. The step is cheap, fully deterministic and, at teaching scale, sufficient to remove the most common case: the same passage stored twice.

Web corpora routinely contain one piece of content reposted many times. When the GPT-3 team cleaned Common Crawl they applied document-level fuzzy deduplication, which reduced the dataset by roughly 10%, in order to cut redundancy and keep the held-out validation set an honest measure of overfitting. Later work showed that deduplication reduces verbatim recitation of training text by roughly an order of magnitude and reaches comparable or better results in fewer steps.

The limits deserve equal treatment. SHA-256 produces a completely different digest when a single character changes, so it cannot detect near-duplicates that differ by punctuation, a deleted sentence or a paraphrase. Near-duplicate detection requires n-grams, MinHash or semantic similarity, together with manual review. Implementing exact deduplication first is reasonable, provided the report states this gap.

A hard ordering constraint applies as well. Deduplication has to cross the boundary between training data and validation or test data, so it must run before splitting. A document that lands in both the training and validation sets makes the model memorise questions instead of learning regularities, and the validation score rises without a real gain.

## A minimal cleaning run

The example splits a Gutenberg text on blank lines and flattens each paragraph to one line, so the next stage can treat one line as a complete sample. The thresholds, the control character set and the document boundaries fit this example corpus only; after copying the script, inspect samples before adopting them for another source.

Write the complete file to \`src/clean_data.py\`, and verify that the editor has not altered backslashes or indentation:

\`\`\`python
from collections import Counter
from hashlib import sha256
from pathlib import Path
import re

RAW_PATH = Path("data/raw/alice.txt")
OUTPUT_PATH = Path("data/processed/documents.txt")

def normalise(text: str) -> str:
    text = text.replace("\\ufeff", "").replace("\\r\\n", "\\n").replace("\\r", "\\n")
    text = re.sub(r"[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f]", "", text)
    return re.sub(r"\\s+", " ", text).strip()

raw_text = RAW_PATH.read_text(encoding="utf-8")
start = raw_text.find("*** START OF THE PROJECT GUTENBERG")
end = raw_text.find("*** END OF THE PROJECT GUTENBERG")
if start == -1 or end == -1:
    raise ValueError("Gutenberg boundaries not found; check data/raw/alice.txt")
body = raw_text[start:end]

seen: set[str] = set()
kept: list[str] = []
counts: Counter[str] = Counter()
for raw in re.split(r"\\n\\s*\\n", body):
    counts["input_paragraphs"] += 1
    text = normalise(raw)
    if not (20 <= len(text) <= 2_000):
        counts["length_filtered"] += 1
        continue
    fingerprint = sha256(text.encode("utf-8")).hexdigest()
    if fingerprint in seen:
        counts["exact_duplicates"] += 1
        continue
    seen.add(fingerprint)
    kept.append(text)

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
OUTPUT_PATH.write_text("\\n".join(kept) + "\\n", encoding="utf-8")
print(dict(counts), {"kept": len(kept), "output": str(OUTPUT_PATH)})
\`\`\`

Run the script and inspect the output:

\`\`\`bash
python src/clean_data.py
python -c "from pathlib import Path; rows=Path('data/processed/documents.txt').read_text(encoding='utf-8').splitlines(); print('paragraphs=', len(rows)); print(rows[:3])"
\`\`\`

Under normal conditions \`kept\` exceeds 100 and the first three entries are ordinary English paragraphs. If \`kept\` is zero, inspect the start of the raw file and the \`START\` marker; relaxing the length threshold would only disguise a broken download. With multi-line documents, locate the real document separator before passing a whole document to the cleaning function, rather than treating every line as an independent sample.

## Cleaning audits and common failures

Each run keeps input and output counts, the rule version and random samples. Sampling covers at least three groups: ordinary text that survived, text removed by the length rule, and text classified as duplicate. Record the seed behind any "random" selection, and do not replace drawn samples with neater ones.

| Metric | How to compute | Warning sign |
|---|---|---|
| Retention rate | kept / input documents | very low: rules may be removing valid data |
| Exact duplicate rate | duplicates / input documents | high: sources were concatenated carelessly |
| Length quantiles | P50/P95 of character counts | a sudden shift suggests a parsing bug |
| Character samples | read the decoded text | residual mojibake, HTML or private data |

Common failures include splitting before deduplicating, which lets duplicates leak across sets; over-cleaning, which strips punctuation, case and formatting along with the signal; reading only statistics while never opening a file; and treating personal or confidential text as safe once it has been "anonymised".

A sound cleaning pipeline performs five functions: read-only originals, scripted rules, traceable versions, explainable statistics and human sampling. If one is missing, the contents of a past deletion cannot be reconstructed later.

## Key points

- Cleaning removes content that teaches the model something wrong or nothing at all; its grounds are training needs and compliance, not appearance.
- Read-only originals, scripted rules and preserved statistics make results reproducible and every deletion explainable.
- Exact deduplication recognises only full duplication after normalisation, and the rule must run before splitting.
- Sampling audits and metrics such as retention rate, duplicate rate and length quantiles form the evidence that the corpus survived cleaning.
`;export{e as default};
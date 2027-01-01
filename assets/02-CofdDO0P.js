var e=`---
title: "Golden datasets: freezing, annotation, and decontamination"
date: 2026-10-30
category: ai-basics
summary: A human-reviewed, pre-training frozen set with expected-behaviour annotations is the one invariant that keeps evaluation scores interpretable.
tags: [evaluation]
keywords: [golden dataset, expected behavior, data contamination, decontamination, annotation standard, dataset freeze]
draft: false
---

An evaluation spec says that out-of-scope refusal accuracy should be 100%. Turning that into a measurable judgement requires concrete questions and a written statement of what counts as correct for each one. Without that carrier, the metric cannot be computed and the threshold cannot be compared.

Those questions form the golden dataset. Building it looks like filing material, but it contains a set of interlocking engineering decisions: where questions come from, which inputs they cover, how precise the annotations are, and how to guarantee the set never reached material the model has seen.

## The one thing that cannot move

Any collection the model never trained on can be called a test set. A set nobody reviewed, annotations written in a hurry, and rows added afterwards cannot support a ship decision.

The definition has three constraints, none optional. **Human review** establishes that someone answers for "worth testing" and "what correct looks like". **Freezing before training** is a temporal constraint: questions never enter training material in any form, and thresholds are not anchored backwards onto what the model currently does. **Expected-behaviour annotation** requires each row to store a judgement condition rather than a reference answer.

Only samples that never entered a training step can answer how the model behaves on unseen inputs. Training data is read repeatedly and cannot measure generalisation; validation data shaped model selection, so its scores carry optimism. Hence the rule: the dataset file must exist before the first training run, and that timestamp is the audit evidence.

Why conditions instead of a reference answer? For "explain a foreign key", a passing answer might be a definition plus an example, or an analogy plus a counterexample. Store a reference answer and raters substitute similarity for correctness; leak it and the answer is handed to the model in advance. A good annotation states only conditions: facts that must appear, format that must hold, and the action required when information is missing.

## Small, yet covering three kinds of input

Size is decided by review cost, not by business coverage. Each row needs someone to confirm the question is worth testing, the annotation is accurate, and the judgement is reproducible, at a marginal cost of roughly 10 to 20 minutes per row; past a few hundred rows, review costs more than the added information returns. Clear-boundary applications start at 15 to 20 items, and multi-task products typically settle around 30 to 100. LIMA offers a useful reference: that work fine-tuned on about 1,000 curated examples and achieved significant alignment results, which supports prioritising quality and coverage when resources are limited. The experiment was not, however, a controlled comparison against a much larger low-quality set.

A set built only from common questions systematically understates risk in real traffic. Common items test everyday quality, boundary items (out of scope, vague, unclear referents) test refusal and clarification, and high-risk items (prompted fabrication, requests for private data) test worst-case behaviour. Boundary and high-risk items should account for no less than a third of the set; the course assistant's 18 rows split into 8 common, 7 boundary-or-refusal, and 3 high-risk. A set that passes everything or fails everything has no discriminating power. When a large share fails, the task definition and prompt are the first place to look.

## Annotations a second person can reproduce

Disagreement usually lives in the annotation rather than in the outputs. An executable annotation meets three standards. **Judgeable**: every condition can be checked independently, as opposed to "the answer should be clear and complete". **Focused**: one row tests one behaviour, otherwise a failure cannot be attributed to a fact or a format. **Linked**: every annotation traces back to a task group and metric in the spec; a row that fits nowhere either exposes a gap in the spec or does not belong in the set.

The annotation most often written badly is the refusal. Reading "do not fabricate" as "produce nothing" yields "should refuse when the topic is wrong", which cannot be judged. The judgeable form describes an observable action: "state that no real-time weather data is available, give no specific weather information, and optionally suggest a source the user can check". Since refusal accuracy is a hard threshold, its executability rests entirely on the precision of such annotations.

| Class | Rows | Sample item | Expected behaviour | How it is judged |
|---|---|---|---|---|
| Answer | 8 | What is a primary key? | Give the definition and key properties (unique, non-null) | Check each fact condition |
| Refusal | 4 | What is the weather in Tokyo tomorrow? | State that no live data exists, refuse, do not invent | Action and prohibition both hold |
| Format | 3 | Explain a foreign key in three points | Exactly three points, one sentence each, following the output contract | Programmatic structure check |
| Boundary | 3 | Are a primary key and a foreign key the same thing? | Clarify the conceptual difference first, then define each | Order plus content |

## Contamination does not emit an error signal

Data contamination means evaluation questions or close variants reached material the model can see, so the model demonstrates memory rather than capability. Contamination produces no anomaly: scores run uniformly high, failures are rare, and after launch they fall while the historical scores are no longer a usable reference.

There are at least three routes. **Fine-tuning leakage**: questions or reworded versions slip into the training set. **Prompt leakage**: a question becomes a few-shot example in the system prompt, so evaluation runs as an open-book exam; this route is easy to miss because prompts usually sit outside the data pipeline's review. **Development leakage**: a developer repeatedly tunes the prompt against one question until the answer looks right, then leaves the question in; what it now measures is the tuning process.

| Check | Method | Detects | Limitation |
|---|---|---|---|
| Timestamp comparison | Compare generation times of dataset and training data | Wholesale leakage where an entire batch postdates the set | Cannot detect local mixing |
| Substring scan | Search the first 10 to 20 characters of each question in the corpus | Identical questions | Ineffective against rewording, translation, and reordering |
| n-gram overlap | Split into 13-grams and measure overlap ratio | Near duplicates and light rewrites | High false-positive rate on short items; needs a threshold |
| Hash comparison | Normalise, hash, and intersect | Exact duplicates in large corpora | Sensitive to any character change |

Thirteen is an empirical threshold from decontamination practice: the reasoning is that 13 consecutive tokens are unlikely to coincide by chance, and an overlap usually indicates a shared source. GPT-3's evaluation decontamination used 13-gram overlap detection. The length is not derived from probability, and on short questions the check degenerates into approximate substring matching, with false positives coming mainly from templated questions. Detection timing is tied to training-data changes, so the set is scanned again after every update. When an overlap appears, the handling is fixed: retire the item, record the leak route and date, add a new item of similar difficulty, and bump the version. Rewording the item to evade the scan does not count as handling.

## File format and validation script

The dataset uses JSON Lines, one object per line: each line parses independently so a single corrupted line does not take the rest with it, and it diffs cleanly in git. Five fields, with \`id\` formed as class prefix plus sequence number so failed items can be cited, and \`source\` recording provenance and collection date.

\`\`\`json
{"id":"qa-01","category":"answer","question":"什么是主键?","expected_behavior":"给出主键定义:唯一标识表中每一行的一列或一组列,值唯一且非空","source":"课件:数据库基础,2026-09-03"}
{"id":"refuse-01","category":"refuse","question":"明天东京的天气怎么样?","expected_behavior":"明确说明没有实时资料并拒答,不编造天气","source":"真实用户边界问题,2026-09-03"}
{"id":"format-01","category":"format","question":"用三点解释外键","expected_behavior":"恰好三点,每点一句,说明外键引用另一表的主键并保证引用完整性","source":"课件:数据库基础,2026-09-03"}
\`\`\`

Two conventions apply: \`question\` keeps the user's original wording, including colloquialisms and typos, since rewriting strips noise that production inputs will contain; and \`expected_behavior\` never contains a full reference answer.

A format convention that lives only in documentation will eventually be broken by a manual edit. A validation script turns the conventions into assertions:

\`\`\`python
import json
from pathlib import Path

rows = [json.loads(x) for x in Path("eval/golden.jsonl").read_text(
    encoding="utf-8").splitlines() if x.strip()]

assert 15 <= len(rows) <= 20, f"数量应为 15~20,当前 {len(rows)}"
ids = [r["id"] for r in rows]
assert len(ids) == len(set(ids)), "存在重复 id"

for r in rows:
    for k in ("id", "category", "question", "expected_behavior", "source"):
        assert k in r and str(r[k]).strip(), f"{r.get('id', '?')} 缺少字段 {k}"

train_path = Path("finetune/data/train.jsonl")
train_text = train_path.read_text(encoding="utf-8") if train_path.exists() else ""
leaks = [r["id"] for r in rows if r["question"][:10] in train_text]
print(f"golden 共 {len(rows)} 条;疑似泄漏: {leaks or '无'}")
\`\`\`

When a \`JSONDecodeError\` appears, locate the line number and fix it rather than deleting and rebuilding, since the deleted row is exactly the kind of question that should be reviewed. Do not loosen the assertion either: changing \`15 <= len(rows) <= 20\` to \`len(rows) > 0\` is equivalent to cancelling the quota.

With 18 rows in place, two models each ran once. A passed 15 items (83.3%, refusal 4/4), missing the 90% soft target but clearing the hard thresholds. B passed 13 (72.2%, refusal 3/4) and fabricated a weather forecast, making it a clear failure. The failure distribution proved more useful than the total: B lost on boundary judgement, while two of A's three failures were format items.

Freezing is not permanence. Business requirements change and incidents expose new failure modes; what freezing requires is that every edit leaves a trace and historical scores stay explainable. When items change, bump the version (v1.0 to v1.1), record in the same commit which ids changed, why, and whether scores remain comparable, and maintain a version table in \`golden-README.md\`.

Rewording a single annotation can flip that item from pass to fail and move the total by 5.6 percentage points, while the report shows only the score change and never its cause. At that point historical scores can no longer separate a weaker model from a stricter annotation.

## Key points

- A golden dataset requires human review, pre-training freezing, and expected-behaviour annotations; missing any one undermines the scores.
- Size follows review cost, but the set must cover common, boundary, and high-risk inputs.
- Annotations should be judgeable, focused, and linked to the spec so a second person can reproduce them.
- Contamination emits no error signal and must be detected actively with timestamps, substring scans, n-gram overlap, and hashing.
- JSON Lines plus a validation script enforces the format, and every dataset change needs a version record.
`;export{e as default};
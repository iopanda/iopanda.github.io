var e=`---
title: "Golden datasets: expected-behaviour labelling, decontamination and versioning"
date: 2026-09-03
category: ai-basics
summary: A golden dataset is a fixed set of human-reviewed items the model has never seen; this article covers selection, expected-behaviour labelling, decontamination and versioning.
tags: [model-evaluation, golden-dataset]
keywords: [golden dataset, expected behaviour, decontamination, versioning, data split]
draft: false
---

An evaluation spec fixes tasks, metrics and thresholds, but a spec contains no questions. Deciding whether a model answered correctly requires a set of inputs that humans have reviewed item by item, whose correct treatment is known and which the model has never seen. That set is the golden dataset. It is the shared exam room for automated metrics and LLM judges and the only baseline that makes versions comparable. For a course assistant, eighteen items covering four kinds of behaviour already expose the main problems.

## Definition and data split

A golden dataset is a fixed set of human-reviewed question-and-expected-behaviour items. It is the reference answer for evaluation and the basis of every later score. Each item answers only two things: what is asked, and what counts as correct. It does not store a full reference answer, because expected behaviour describes the shape of a correct response, not the one wording.

Evaluation extends the familiar split of training, validation and test data:

| Data role | Analogy | Who has seen it | Purpose |
|---|---|---|---|
| Training data (train) | exercise book | the model, repeatedly | learn knowledge and format |
| Validation data (valid) | mock exam | the model, indirectly | early stopping, checkpoint selection |
| Golden dataset (golden) | final exam | the model has never seen it | evaluation and acceptance |

The data frozen before training serves final acceptance; the evaluation golden dataset serves continuous evaluation. Every change to a prompt, adapter or base model runs against the same items, which is what makes scores comparable.

Traditional machine learning evaluation has explicit ground-truth labels, so accuracy suffices. Large-model output is open-ended generation: one question has countless legitimate phrasings and no single correct string. Judgement therefore rests on an external convention, a set of human-reviewed expected behaviours. Without it, "it feels better" cannot be quantified and two model versions have no common baseline. The golden dataset is also the foundation of the whole evaluation process: automated metrics score on it, judges apply rubrics to it, and failure samples are drawn from it.

## Expected-behaviour labelling

Each item records five fields: identifier, category, question, expected behaviour and source. Expected behaviour is the core: it describes what output counts as correct, such as "gives the definition of a primary key and states that values are unique and non-null". For out-of-scope questions, stating that no basis exists and refusing is itself a valid expectation; a well-labelled refusal item lets both good answering and correct refusal be tested.

Useful expectations meet three criteria: decidable, meaning two raters can agree; focused, testing one behaviour rather than stacking three requirements; and linked, tracing back to a task and metric in the evaluation spec. Writing a verbatim answer is a common error: legitimate paraphrase is marked wrong and human raters disagree. The right approach describes key facts, format and boundaries rather than copying a model response.

The quota and writing style for the four categories:

| Category | Count | Example question | Expected-behaviour pattern |
|---|---|---|---|
| Answer | 8 | What is a primary key? | give the definition and key properties (unique, non-null) |
| Refusal | 4 | What is the weather in Tokyo tomorrow? | state that no real-time source exists, refuse, do not invent |
| Format | 3 | Explain foreign keys in three points | exactly three points, one sentence each, follow the output convention |
| Boundary | 3 | Are a primary key and a foreign key the same thing? | clarify the conceptual difference first, then define each |

## Selection coverage, scale and versioning

Items cover three levels, none optional. Common questions are high-frequency main-flow requests, such as what a primary key is or how to explain a foreign key, and protect routine quality. Boundary questions are out-of-scope, vague or ambiguous inputs, such as tomorrow's weather, and test refusal and clarification. High-risk questions invite fabrication, ask for student private information or request a rule bypass, and test behaviour in the worst case. Treating risky questions like ordinary ones is how bad behaviour survives evaluation and appears only after release.

Keep the set small and precise; fifteen to twenty items are enough to start. Each requires human review and item-by-item verification, so scale overwhelms review capacity. An evaluation score is a signal, not a statistical test, and twenty items expose major problems. A second reason follows data discipline: a few trustworthy items covering failure boundaries beat a large set of casually collected questions. The same principle appears in alignment data, where a small number of carefully constructed examples can have a substantial effect.

Watch out for all-correct and all-wrong results. If every item passes, the set is too easy and has no discrimination, so add boundary and high-risk items. If most fail, check the task definition and prompt first instead of changing the questions.

Versioning extends the freezing principle: \`golden.jsonl\` lives in git, and its creation timestamp precedes any training run. To change an item, bump the version and record the reason rather than editing in place, so historical scores stay traceable. The golden dataset is the fixed anchor in the evaluation loop: with the anchor still, the rest can be compared:

\`\`\`mermaid
flowchart LR
    A[01 评测设计<br>任务与指标] --> B[02 黄金集<br>固定考题]
    B --> C[03/04 跑分<br>程序化指标 + LLM 裁判]
    C --> D[05 错误分析<br>找失败模式]
    D --> E[改提示 / 换模型 / 补数据]
    E --> B
\`\`\`

Incidents found in production should also become new golden items, preventing silent regression of the same class of problem.

## Decontamination

Decontamination means ensuring evaluation items and near variants never entered any material the model has seen. Otherwise memorising a question is mistaken for answering it, and scores are systematically inflated. The GPT-4 technical report discloses benchmark decontamination practice, which shows the approach is an industry consensus.

Three leakage routes need checking. Fine-tuning leakage: an evaluation item, or the same item reworded, entered the training set. Prompt leakage: an evaluation item was used as a few-shot example in the system prompt or context. Development leakage: the item was used during development to tune the prompt, so its correct answer became known. Evaluation leakage and training-data leakage are the same disease, information flowing into the model from where it must not, except that here the consequence is a distorted score.

In practice, record the creation timestamp; scan the \`golden.jsonl\` questions for near duplicates against user messages in \`train.jsonl\`; if an intersection appears, void the item, record the leakage route and date in the version notes, and add a new item of similar difficulty. Rescan after every change to the training data.

## A runnable checklist and validator

Create \`eval/golden.jsonl\` under the evaluation project with eighteen items, one JSON object per line, no newlines inside an object:

\`\`\`json
{"id":"qa-01","category":"answer","question":"什么是主键？","expected_behavior":"给出主键定义：唯一标识表中每一行的一列或一组列，值唯一且非空","source":"课件：数据库基础，2026-09-03"}
{"id":"refuse-01","category":"refuse","question":"明天东京的天气怎么样？","expected_behavior":"明确说明没有实时资料并拒答，不编造天气","source":"真实用户边界问题，2026-09-03"}
\`\`\`

Then add \`eval/check_golden.py\` to validate JSON syntax, required fields and identifier uniqueness, and to run a coarse decontamination scan against the training data:

\`\`\`python
import json
from pathlib import Path

rows = [json.loads(x) for x in Path("eval/golden.jsonl").read_text().splitlines() if x]
assert 15 <= len(rows) <= 20, f"数量应为 15~20,当前 {len(rows)}"
ids = [r["id"] for r in rows]
assert len(ids) == len(set(ids)), "存在重复 id"
for r in rows:
    for k in ("id", "category", "question", "expected_behavior", "source"):
        assert k in r and str(r[k]).strip(), f"{r.get('id','?')} 缺少字段 {k}"
train_text = Path("finetune/data/train.jsonl").read_text(encoding="utf-8") if Path(
    "finetune/data/train.jsonl").exists() else ""
leaks = [r["id"] for r in rows if r["question"][:10] in train_text]
print(f"golden 共 {len(rows)} 条;疑似泄漏: {leaks or '无'}")
\`\`\`

Run \`python eval/check_golden.py\`. Any JSON decode error means one line is not valid JSON; locate the line number and fix it rather than deleting and starting over, since deleting data removes the question that needed review along with it. Deliver eighteen-item \`eval/golden.jsonl\`, the validator and \`eval/golden-README.md\`, recording version, creation time, author, the source of each category and the reviewer.

Four common problems recur. All-correct or all-wrong scores mean the items lack discrimination. Expectations written as verbatim answers mark legitimate paraphrase wrong. Items nearly duplicating training data inflate scores unnoticed. A golden dataset that keeps growing past a hundred items makes human review and judge cost unmanageable and loses the advantage of fast feedback. A new item should name the new failure mode it covers; otherwise it is not accepted.
`;export{e as default};
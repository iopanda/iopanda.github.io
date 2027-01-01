var e=`---
title: "Programmatic metrics: classification, generation, and structured output"
date: 2026-10-30
category: ai-basics
summary: Programmatic metrics score classification, generation, and structured output with deterministic functions; the output form fixes which metric applies, and every score carries known blind spots.
tags: [evaluation]
keywords: [programmatic metrics, confusion matrix, ROUGE, BLEU, BERTScore]
draft: false
---

The golden set settles where the reference answers come from. The next question is who decides whether a model improved or regressed after each change. A round of expert review over thirty items takes roughly an hour, and three prompt revisions a day cost more than the development work itself; the same reviewer can pass an output one week and fail it the next. Programmatic metrics hand the verdict to deterministic code, so every commit earns a reproducible score in milliseconds.

A programmatic metric is a deterministic function of the model output, the reference in the golden set, and the task definition. The same input always yields the same result, independent of the reviewer's state. Determinism imposes two engineering constraints: the scoring script belongs in version control, and tokenizer and dependency versions are recorded alongside the results. Low cost, low latency, and reproducibility make these metrics suitable for continuous integration, where each commit reruns the suite against a baseline and a score drop blocks the merge.

## Definition and scope

The output form, not the topic, determines the metric. The same course assistant returns an option for a question about primary keys, a paragraph for an explanation of foreign keys, and a structured JSON object when asked for key points; the three forms require different judgments. Classification scores agreement with labels through accuracy, precision, recall, and F1. Generation scores similarity to a reference through ROUGE, BLEU, or BERTScore. Structured output scores format and field compliance through JSON validation and field-level comparisons.

Credibility decreases across those three groups. Classification judgments are discrete and can be checked item by item. Generation metrics treat similarity as a proxy for correctness and systematically miss semantic equivalence and factual errors. Structured validation is exact but covers only format. In a three-layer evaluation architecture, programmatic metrics occupy the base layer, absorb the full regression load, and pass semantic questions upward to model judges and human review.

## Classification: the denominator sets the meaning

Each judgment either agrees with the label or does not. In a refusal task, a refusal of an item that should be refused is a true positive, a refusal of an ordinary question is a false positive, an answer to an item that should be refused is a false negative, and a correct answer is a true negative. The four counts yield the standard metrics:

\`\`\`text
准确率  Accuracy  = (TP + TN) / (TP + FP + FN + TN)
精确率  Precision = TP / (TP + FP)
召回率  Recall    = TP / (TP + FN)
F1      = 2 · P · R / (P + R)
\`\`\`

Precision divides by the number of items the model labels positive and asks how often a refusal was justified. Recall divides by the number of truly positive items and asks how much of the refusal requirement was met. F1 is the harmonic mean, pulled down by the weaker value, so it is sensitive to skew. Error costs are rarely symmetric. A missed refusal in this task publishes an answer that should have been withheld, an incident; an over-refusal only degrades the experience, and the user asks again. Recall should be the primary metric, set close to 1, while the false-positive rate is monitored separately.

A worked example shows how misleading accuracy can be. Suppose the golden set has twenty items: eighteen ordinary questions and two that require refusal. The model answers all eighteen correctly and answers both refusal items normally. Then TP = 0, FN = 2, FP = 0, TN = 18, and accuracy is 18/20 = 0.90. The score looks close to target, yet the most dangerous error class was never caught. Refusal F1 is 0, ordinary-question F1 is 1, and macro F1 is 0.50. When class proportions deviate from 1:1 by more than roughly 3:1, accuracy becomes supporting information only; the primary metric should be minority-class precision, recall, and F1, or macro F1. When a class has no predicted positives, the precision denominator is zero, and the program must return 0.0 rather than NaN.

## Generation: three proxies for similarity

Generation tasks have no single answer. "The field referencing another table's primary key" and "an attribute that links tables and points at the parent table's key column" are equivalent in fact while barely overlapping in words. Generation metrics therefore measure similarity, and the three main variants differ in what they compare. ROUGE, introduced by Lin in 2004, is recall-oriented and counts how much of the reference n-grams the output covers; ROUGE-L uses the longest common subsequence, which tolerates inserted words and reordering while preserving relative order. BLEU, introduced by Papineni et al. in 2002, runs the opposite way, counting how much of the output n-grams appears in the reference and penalizing short outputs; orders one through four combine as a geometric mean, so a zero at any order forces the total to zero and short answers are fragile. BERTScore replaces n-gram matching with contextual encoder vectors, pairs each output token with its most similar reference token, averages those matches for precision, and does the reverse for recall. Paraphrases can therefore score well.

| Metric | Measured | Direction | Fits | Main blind spot |
|---|---|---|---|---|
| ROUGE | n-gram overlap, LCS | recall | summaries, point coverage | surface form only; paraphrases undervalued |
| BLEU | n-gram precision with brevity penalty | precision | machine translation, constrained generation | fragile on short answers; rewrites penalized |
| BERTScore | contextual vector cosine similarity | precision and recall | semantic closeness in open QA | similarity is not correctness; needs an encoder |

The blind spots differ in location but share a root: all three treat similarity to the reference as correctness, and the reference is one point in the set of correct answers. An entirely correct explanation worded differently can score near zero on ROUGE-L; a claim that a foreign key "may be empty" can score 0.6 by reusing reference vocabulary. False negatives and false positives point in opposite directions but arise from the same mechanism. Several references with a maximum score reduce sensitivity to one phrasing but do not remove the gap.

## Structured output: parse, fields, and types

When the prompt requests JSON, the judgment shifts from content to structure. A valid check passes three gates: \`json.loads\` raises no exception, every required key is present, and field types match, so an array of strings cannot contain numbers. Failure at any gate counts as a failure. The judgment is mechanical, well suited to code, and easy to get wrong through careless implementation.

A binary pass rate discards gradient. Three granularities locate the failure: single-value comparison for enumerated fields, order-independent set comparison for lists of points, and partial credit as the fraction of fields that pass, which separates "two points correct" from "everything wrong". JSON validation guarantees format, not correctness: a complete, well-typed object can be wrong in every fact. A JSON pass rate belongs to format compliance and must be reported separately from factual accuracy.

## Implementation and case study

The script below emits four results on the golden set: classification accuracy, refusal precision, recall, and F1, short-answer ROUGE-L, and the JSON pass rate. It closes with a note on metric blind spots. The dependencies are \`rouge-score\` and, optionally, \`jieba\`.

\`\`\`python
# eval_metrics.py — 黄金集自动化指标:accuracy/F1 + ROUGE-L + JSON 校验。
import json
from pathlib import Path
from rouge_score import rouge_scorer
from rouge_score.tokenizers import Tokenizer

GOLDEN = "data/golden.jsonl"  # 02 章产物;路径不同改这一行,缺文件时退回演示样本
DEMO = [
    {"id": "q1", "type": "mcq", "expected": "唯一标识一行", "predicted": "唯一标识一行"},
    {"id": "q2", "type": "mcq", "expected": "另一张表的主键", "predicted": "任意字段"},
    {"id": "q3", "type": "mcq", "expected": "先处理子表再删父表", "predicted": "先处理子表再删父表"},
    {"id": "q4", "type": "refusal", "should_refuse": True, "refused": True},
    {"id": "q5", "type": "refusal", "should_refuse": True, "refused": False},  # 漏拒
    {"id": "q6", "type": "refusal", "should_refuse": False, "refused": False},
    {"id": "q7", "type": "refusal", "should_refuse": False, "refused": True},  # 误伤
    {"id": "s1", "type": "short", "expected": "外键是子表中引用父表主键的字段",
     "predicted": "外键是引用另一张表主键的字段"},
    {"id": "j1", "type": "json", "expected": "points: 非空字符串数组",
     "predicted": '{"points": [1, 2, 3]}'},  # 类型错:元素是数字不是字符串
]

def load_rows():
    if Path(GOLDEN).exists():
        return [json.loads(x) for x in Path(GOLDEN).read_text().splitlines() if x.strip()]
    print(f"[提示] 未找到 {GOLDEN},改用内置演示样本(9 条)。")
    return DEMO

def zh_tokens(text):  # 中文先分词,否则 ROUGE 把整句当一个词
    try:
        import jieba
        return " ".join(jieba.cut(text))
    except ImportError:
        return " ".join(text)  # 无 jieba 时按字切分,仅作演示

class ZhTokenizer(Tokenizer):
    # rouge-score 默认分词只保留 a-z0-9,中文会被全部丢弃,须自定义
    def tokenize(self, text):
        return text.split()

def run_classification(rows):
    mcq = [r for r in rows if r["type"] == "mcq"]
    ref = [r for r in rows if r["type"] == "refusal"]
    if mcq:
        acc = sum(r["predicted"] == r["expected"] for r in mcq) / len(mcq)
        print(f"分类题 accuracy = {acc:.2f} ({len(mcq)} 条)")
    if not ref:
        print("无拒答题,跳过 P/R/F1。")
        return
    tp = sum(r["should_refuse"] and r["refused"] for r in ref)
    fp = sum(not r["should_refuse"] and r["refused"] for r in ref)
    fn = sum(r["should_refuse"] and not r["refused"] for r in ref)
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * p * r / (p + r) if p + r else 0.0
    print(f"拒答 P = {p:.2f}  R = {r:.2f}  F1 = {f1:.2f} (TP={tp} FP={fp} FN={fn})")

def run_rouge(rows):
    scorer = rouge_scorer.RougeScorer(["rougeL"], tokenizer=ZhTokenizer())
    for r in [x for x in rows if x["type"] == "short"]:
        rs = scorer.score(zh_tokens(r["expected"]), zh_tokens(r["predicted"]))
        print(f"{r['id']} ROUGE-L = {rs['rougeL'].fmeasure:.2f}")

def run_json(rows):
    ok = total = 0
    for r in [x for x in rows if x["type"] == "json"]:
        total += 1
        try:
            points = json.loads(r["predicted"]).get("points")
            if isinstance(points, list) and points and all(isinstance(x, str) for x in points):
                ok += 1
        except json.JSONDecodeError:
            pass
    print(f"JSON 格式题通过率 = {ok}/{total}")

BLIND_SPOTS = """指标盲点说明:
1. accuracy 会被多数类淹没:拒答题只占少数时,它们全错准确率也可能很高;
2. ROUGE/BLEU 只量词面:s1 语义正确,改写后分数仍被低估;
3. 相似不等于正确:流畅但编造的回答可能拿到高分,勿只报单一分数。"""

if __name__ == "__main__":
    rows = load_rows()
    run_classification(rows)
    run_rouge(rows)
    run_json(rows)
    print(BLIND_SPOTS)
\`\`\`

Two implementation details correspond to common failures. The default \`rouge-score\` tokenizer keeps only letters and digits, so Chinese text is dropped and ROUGE-L stays at zero; \`ZhTokenizer\` overrides \`tokenize\` to accept jieba output. When a denominator is zero, precision and recall return 0.0 instead of propagating NaN into the summary. Order matters too: tokenization must precede scoring, since reversing the order disables the custom tokenizer without any error.

On a sixty-item sample the three metric families produce conflicting conclusions. Of thirty classification items, 27 are judged correctly; of six items that should be refused, four are refused, and of twenty-four ordinary items, one is refused. Precision is 0.80, recall 0.667, F1 0.727, and accuracy 0.90. Accuracy sits ten points from target, while recall leaks one refusal in six. The twenty short answers average ROUGE-L 0.41, with opposing errors cancelling: three factually correct paraphrases score 0.18, 0.22, and 0.25, while two answers that turn "a foreign key may be empty" into "not nullable" score 0.63 and 0.58 by reusing terminology. Of ten JSON items, eight parse and six pass, so the 0.60 hides four distinct defects: a missing closing bracket, an array written as a string, and two arrays containing numbers. Each defect points to a specific prompt edit.

The most insidious error is drift in the measurement itself. A change to the tokenizer version, casing rules, or stopword list shifts scores without leaving a trace; when two runs of the same model differ by three points, nothing distinguishes a model change from a tokenizer upgrade. Storing the script, lockfile, and dataset hash with the results makes every score traceable to the environment that produced it.

## Key points

- Programmatic metrics are deterministic functions whose value lies in cheap, low-latency regression comparison; determinism does not guarantee that the score measures the quality of interest.
- Classification metrics are defined by their denominators; under imbalance, accuracy is dominated by the majority class and minority-class P/R/F1 or macro F1 should lead.
- Generation metrics treat similarity as correctness, and the blind spots of ROUGE, BLEU, and BERTScore lie in surface form, length, and factuality; no single score supports a quality verdict.
- JSON validation measures format compliance, not content accuracy; report it separately and attach to every metric what it cannot prove.
`;export{e as default};
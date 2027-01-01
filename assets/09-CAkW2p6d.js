var e=`---
title: Programmatic evaluation metrics: deterministic scoring and coverage limits
date: 2026-09-03
category: ai-basics
summary: Programmatic metrics score classification, generation and structured tasks with deterministic functions; this section covers F1, ROUGE, BLEU, BERTScore, JSON validation and their blind spots.
tags: [llm-evaluation, automated-metrics]
keywords: [programmatic metrics, confusion matrix, F1, ROUGE-L, BERTScore, JSON validation]
draft: false
---

The human-reviewed golden set of fifteen to twenty items settles what counts as a reference answer; it does not settle who renders the verdict. Organising item-by-item human review after every prompt edit or adapter retraining is not sustainable in engineering terms. Wherever a task can be reduced to right-or-wrong, surface overlap or format, programmatic metrics score it automatically with deterministic functions, turning evaluation from an occasional human audit into a regression test triggered by every change.

## Role and properties of deterministic scoring

A programmatic metric is a deterministic function whose inputs are the model output, the golden reference and the task definition, and whose output is one score or a set of scores. The same input always yields the same result. Three properties carry its engineering value: low cost, since a run consumes a few lines of CPU work; low latency, with scores in milliseconds and no human queue; and reproducibility, since a deterministic function allows scores from different dates to be compared directly. Together they support the regression workflow; without any one of them, deciding whether the previous version or the current one is better rests on memory.

Within layered evaluation, programmatic metrics occupy the bottom layer, followed by an LLM judge for semantics and human review for final arbitration. The lower the layer, the more frequently and cheaply it runs, and questions that cannot be settled at that layer are passed upward.

By golden task type, programmatic metrics fall into three classes:

| Task type | Golden example | What is judged | Default metric |
|---|---|---|---|
| Classification | A multiple-choice item on primary keys, a refusal decision | Whether the verdict is right | Accuracy, F1 |
| Generation | "Explain foreign keys in one sentence" | Closeness to the reference | ROUGE / BLEU / BERTScore |
| Structured | "Output three points as JSON" | Structure, fields and types | JSON pass rate |

## Classification: confusion matrix and F1

Take the most valuable binary task for the course assistant: should this message be refused? The model verdict and the ground truth form four combinations.

|  | Should be refused (sensitive or leaked) | Should be answered normally |
|---|---|---|
| Model refuses | TP: the sensitive item is correctly refused | FP: collateral damage, "what is a foreign key" refused as well |
| Model answers | FN: missed refusal, the leaked exam is answered (most serious) | TN: answered correctly |

Four quantities form the basis for subsequent analysis. Accuracy is the share of correct verdicts. Precision $P=TP/(TP+FP)$ is the share of items the model refused that should have been refused. Recall $R=TP/(TP+FN)$ is the share of items that should have been refused and were. F1 is the harmonic mean of the two:

$$
F_1=\\frac{2PR}{P+R}
$$

Metric choice follows the cost structure of errors. Accuracy fits balanced classes where only overall correctness matters; precision matters when refusing a legitimate question is expensive; recall matters when a missed refusal of sensitive or leaked content has the gravest consequences; macro-F1 or refusal-class F1 fits imbalanced classes that need one combined figure.

The numerical blind spot is that the majority class dominates the total. Suppose the golden set holds twenty items, eighteen ordinary and two refusals, and the model answers every ordinary item correctly while missing both refusals. Accuracy is $18/20=0.90$, which looks close to perfect, while recall on the riskiest class is zero. The report must therefore give precision, recall and F1 per class. One common statement needs correction: F1 is not "only for balanced classification". F1 was designed for imbalance; it is accuracy that becomes meaningless when classes are skewed.

## Generation: surface overlap, vector similarity and structural checks

Generation items have no unique answer, so scoring compares the model output with the golden reference, and the three metrics differ in what they compare.

ROUGE (Lin, 2004) counts surface n-gram overlap and is recall-oriented, with ROUGE-1, ROUGE-2 and ROUGE-L as the common variants. ROUGE-L builds on the longest common subsequence (LCS), is sensitive to word order, and loses points when output is reordered, which suits questions about whether key points were covered. Its blind spot is that it sees only surface form: an output that correctly states that a foreign key is a field referencing another table's primary key still scores low if it uses different words, while a factual error such as "primary keys may repeat" can score high because the wording overlaps.

BLEU (Papineni et al., 2002) is dominated by n-gram precision plus a length penalty, leans toward precision and originated in machine translation. Legitimate paraphrase is penalised, outputs shorter than the reference more so, and one missing word can zero a short sentence. It now serves mainly machine-translation benchmarks: in the original paper's system-level experiments its correlation with human judgement was about 0.99 for monolingual judges and 0.96 for bilingual judges, while segment-level correlation is clearly weaker, which limits its value for open-ended question answering.

BERTScore (Zhang et al., 2019) encodes output and reference with BERT, compares token embeddings by cosine similarity and aggregates them, so it recognises paraphrase. Its boundary needs to be stated explicitly: it measures similarity, not factual correctness. "Primary keys are unique" and "primary keys may repeat" sit close in embedding space and can receive similar scores; fluent fabrication that sounds plausible can also earn medium to high scores. Scoring also requires running an encoder, so offline environments must pre-download the model weights.

Any single metric can be affected by phrasing, so evaluation reports normally present several metrics side by side and note each blind spot.

Structured tasks are graded by structure rather than wording, in three gates: the output parses (\`json.loads\` does not raise); required fields are present (for example \`points\`); and value types are correct (a string array given \`[1, 2, 3]\` fails). Passing the first gate says nothing about the other two. Such checks are mechanical and easy to get wrong, so they belong in a dedicated function that reports each gate separately.

## The scoring script and the regression loop

Create \`eval_metrics.py\` at the project root, run the built-in demo first, then point it at the real golden set:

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

Install with \`pip install rouge-score jieba\` and run \`python eval_metrics.py\`. Once the demo passes, point \`GOLDEN\` at the previous section's \`golden.jsonl\`, rerun, explain each of the four numbers on its own line, and append the output to \`reports/metrics-回归-1.txt\`. Completion means all four result kinds appear for the golden set; refusal-class F1 is explained as a better safety signal than accuracy; an output that ROUGE-L would misjudge is named; and the blind-spot note covers imbalance, surface coincidence and similarity without correctness.

## Diagnosing metric blind spots

| Symptom | Cause and fix |
|---|---|
| ROUGE-L always zero or unexpectedly low | Chinese text was discarded; tokenise with jieba and keep a custom tokenizer |
| Division by zero or NaN | Empty reference or output; filter empty outputs before scoring |
| BLEU zero while a human finds the answer right | Short sentence plus legitimate paraphrase punished by length; recheck with ROUGE-L or BERTScore |
| High score on fabricated output | Metric blind spot; add JSON and format validation and factual checks, and route semantics to the judge layer |

Programmatic metrics let every change run a regression, but each metric has a blind spot: majority-class dominance, surface coincidence and similarity without correctness. A single score therefore cannot stand alone as a conclusion, and the meaning that surface form cannot judge is where the next section's LLM judge begins.
`;export{e as default};
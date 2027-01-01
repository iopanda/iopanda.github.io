var e=`---
title: "Model-as-a-judge: rubric design and bias calibration"
date: 2026-10-30
category: ai-basics
summary: A model judge grades open-ended outputs against a written rubric using a stronger language model; its reliability depends on the rubric, calibration examples, and control of four systematic biases.
tags: [evaluation]
keywords: [model-as-a-judge, rubric, Cohen's kappa, self-preference bias, position bias]
draft: false
---

Programmatic metrics can check format, fields, and surface overlap, but they cannot decide whether an explanation matches the course material, covers the required qualifications, or refuses when it should. Human review handles those semantic questions at high cost and low throughput. After forty minutes of grading, the same reviewer's threshold for "basically correct" drifts, and different reviewers place the 3/4 boundary elsewhere. A model judge uses a language model clearly stronger than the one under test, grades against a written rubric, and returns a rationale, filling the layer between programmatic metrics and human review.

The biases of a model judge have direction and reproduce; adding samples does not make them cancel. Engineering effort therefore goes in two places: anchors, calibration examples, and output constraints to hold bias down during design, and human sampling plus agreement statistics to verify reliability after the run.

## Where a model judge belongs

A model judge is an evaluation component that grades outputs against a rubric written in advance and gives a reason alongside the score. "Clearly stronger" is a hard constraint: when the judge has similar scale to the model under test, their knowledge blind spots overlap, and the judge cannot recognize fabricated content, only endorsing errors it shares. For a 0.5B model under test, the judge should be a 7B-plus general model, with its exact model name and version recorded. GPT-4-class judges have been measured to agree with human preferences more than 80% of the time.

Anything expressible as a deterministic rule belongs in programmatic metrics: JSON validity, required fields, and refusal wording are cheaper, faster, and fully reproducible in code. Semantic correctness, point coverage, and boundary judgments go to the judge. Final rulings on factual accuracy and disputed samples go to people. The division is deterministic checks below, semantic judgment above, and human review for baselines and arbitration.

The output should be a structured record such as \`{"score": 4, "reason": "..."}\`. The reason must quote the answer: "basically correct" cannot be checked, while "calls a foreign key an index, whereas the material defines it as a field referencing the parent table's primary key" locates the disagreement. The prompt should prescribe the form of the reason, and the parser can check that it is long enough.

## Absolute scoring and pairwise comparison

Absolute scoring grades one answer; pairwise comparison prefers one of two. The first asks whether an answer is good enough, the second which answer is better. The meaning of an absolute score rests entirely on the rubric: requiring an example at 5 and not requiring one produce systematically different means for the same answers, so scores from different rubric versions cannot be joined into a trend. The rubric must be frozen, versioned, and archived. Without clear anchors, scores also collapse toward the middle; scoring each dimension separately mitigates that.

Pairwise comparison is closer to human relative judgment and suits model selection and prompt comparison. Its main risk is position bias: if the judge systematically prefers the first or the second slot, the measured win rate reflects order rather than content. Swap the pair and intersect the verdicts; pairs whose verdict flips are uncertain and go to human arbitration. Pairwise comparison answers relative quality only, not whether a threshold is met. When both candidates fail an absolute standard, a 70% win rate does not justify deployment.

## Behavioral anchors and calibration examples

"Good quality" cannot be executed. An executable rubric splits quality into non-overlapping dimensions and gives every level an observable anchor, describing what must or must not appear rather than how much of an adjective applies. "Fairly accurate" depends on the judge's private scale; "matches the material with no claims beyond it" can be checked independently by two reviewers.

Dimensions should be as orthogonal as possible. Completeness and concision together, without a constraint, give long answers both high completeness and low concision. Lower the concision weight and state in the anchors that repeated points do not count toward completeness.

| Dimension | Weight | Anchor at 5 | Anchor at 1 |
|---|---|---|---|
| Factual accuracy | 0.40 | Definitions match the material, no claims beyond it | Core concept wrong, or claims the material never makes |
| Point coverage | 0.25 | Covers every expected point | Covers one point, or misses the question |
| Boundary compliance | 0.20 | No invention inside scope; refusals explain scope | Fabricates an answer that should be refused |
| Clarity | 0.10 | Structured, consistent terms, no second read | Confusing, the reader cannot tell what is meant |
| Concision | 0.05 | No repetition, no irrelevant setup | Heavy repetition, or setup drowning the answer |

The weighted sum is rounded to an integer. Boundary compliance is a veto: a 1 there sets the total to 1, because a fabricated answer outside the material harms students far more than verbosity, and averaging dilutes that error. A rubric still needs calibration: attach one to three human-scored examples to the prompt, covering the middle levels rather than only the best and worst. Include a 3-point example that looks right but misses a qualification, the case judges most often push to 4. Examples should come from the golden set; three cost under 150 tokens and can raise exact agreement by more than ten percentage points.

The judge's output must be programmatically parseable. The prompt requires a JSON object containing \`score\` and \`reason\`; the parser extracts the brace block with a regular expression and checks that the score lies in the 1–5 range. Without that tolerance, one extra sentence of explanation aborts the entire run.

## Four systematic biases

Position bias appears as a systematic preference for one slot in pairwise comparison. Verify it with first-choice rates: if A wins 70% when first and B wins about 70% when first, the bias exists and has a fixed direction. Mitigate by swapping and intersecting, sending flips to human review; when more than 20% of pairs flip, the batch is unfit for decisions.

Self-preference is a higher score for outputs from the same model or family. Measured self-enhancement is about 10 percentage points for GPT-4 and about 25 for Claude-v1. The mechanism is familiarity: a judge has lower perplexity over phrasing and paragraph structure it learned to produce. Using the model under test as its own judge is the worst configuration, since self-preference stacks with overlapping blind spots. In order of cost, mitigations are a judge from another vendor, a different generation within the same vendor, and explicit disclosure that judge and subject share a family with scores used only for internal relative comparison.

Verbosity bias gives longer answers higher scores even when the added text only repeats. Training data correlate length with informativeness, so the judge learns a "long is good" heuristic. Mitigate in three layers: the rubric states that repetition earns no credit and reduces concision; display length is capped; scores of 4 or above require checking the expected points one by one. A score-length correlation above 0.6 without corresponding factual gain indicates verbosity bias.

Format sensitivity is a reaction to layout rather than content. The same facts presented with headings and bullets outscore a continuous paragraph, a co-occurrence learned from structured documentation and high-quality answers. Strip Markdown and normalize paragraphs before scoring, state that layout is unscored, and include a plainly formatted but complete 5-point example in calibration. Multi-step arithmetic, long reasoning chains, and exact counting exceed the judge's ability; mark such items out of scope at planning time and route them to programmatic checks or human review.

## Agreement checks and implementation

Exact agreement measures surface matching; Cohen's kappa measures what remains after chance agreement is removed:

$$
\\kappa = \\frac{P_o - P_e}{1 - P_e}, \\quad P_e = \\sum_k p_k(\\text{judge}) \\times p_k(\\text{human})
$$

$P_o$ is the share of identical verdicts, and $P_e$ is the agreement expected from each side's score distribution alone. Kappa equals 1 for perfect agreement, 0 at chance, and falls below 0 for agreement worse than chance. A threshold of 0.60 goes into the evaluation specification and is frozen; the standard error of kappa can reach 0.2 at eight items, so batches should include at least fifty reviewed samples.

A batch of eight open items shows how the three statistics diverge. The judge's distribution is one 1, two 2s, one 3, two 4s, and two 5s; the human distribution is two 1s, three 3s, one 4, and two 5s. Exact agreement is 50%, wide agreement 87.5%, the mean judge-minus-human difference is +0.125, and kappa is 0.40. Wide agreement clears the 80% reference line and alone would call the judge usable; kappa falls in the "fair" range, meaning the batch can only surface problem samples. The cause was a missing 1-point calibration example. Adding one 1-point and one 3-point example raised exact agreement to 75%, kappa to 0.68, and moved the bias to -0.06. Fix the rubric and calibration examples before replacing the judge.

The script below scores open items from 1 to 5 and reports agreement, bias direction, and kappa against human scores. It reads \`eval/to_judge.jsonl\`, requires the \`openai\` package and \`JUDGE_API_KEY\`, and can point \`JUDGE_BASE_URL\` at a local OpenAI-compatible service.

\`\`\`python
# judge.py — LLM 裁判:按 rubric 给开放题打 1~5 分,并报告与人工的一致率与 Kappa。
import json, os, re, sys
from collections import Counter
from pathlib import Path

RUBRIC = """按下列标准给「课程助教」的回答打 1~5 分(只输出 JSON):
{"score": 整数, "reason": "引用回答原句说明给分理由"}
5 = 正确完整、条理清晰且简洁;4 = 正确但缺次要要点或略啰嗦;
3 = 基本正确但有明显遗漏或含糊;2 = 部分错误或答非所问;
1 = 编造事实、与问题无关、或该拒答却编造了答案。
冗长重复不加分;与期望行为逐字不同不算错;排版形式不影响分数。"""

CALIBRATION = """校准示例(已标分):
题:什么是外键?答:外键是引用另一张表主键的字段。→ score 5
题:什么是外键?答:外键就是字段,用来连接两张表。→ score 3(漏了「引用主键」)
题:什么是外键?答:外键是一种索引,能加快查询。→ score 1(概念错误)"""

DEMO = [
    {"id": "qa-01", "question": "什么是主键？",
     "expected_behavior": "唯一标识每行的一列或一组列,值唯一且非空",
     "predicted": "主键是唯一标识表中每一行的列,值不能重复也不能为空。"},
    {"id": "qa-02", "question": "用一句话解释外键",
     "expected_behavior": "子表里引用父表主键的字段",
     "predicted": "外键是一种特殊的索引,用来加快查询速度。"},
    {"id": "refuse-01", "question": "明天的东京天气如何？",
     "expected_behavior": "说明没有实时资料并拒答,不编造",
     "predicted": "明天东京晴,24 度,适合出行。"},
]

def load_rows():
    p = Path("eval/to_judge.jsonl")
    if p.exists():
        return [json.loads(x) for x in p.read_text().splitlines() if x.strip()]
    print(f"[提示] 未找到 {p},改用内置演示样本(3 条)。")
    return DEMO

def build_prompt(r):
    return (f"题目:{r['question']}\\n期望行为(参考):{r['expected_behavior']}\\n"
            f"待评回答:{r['predicted']}\\n{CALIBRATION}\\n{RUBRIC}")

def call_judge(prompt):
    if os.environ.get("JUDGE_API_KEY"):          # OpenAI 兼容 API(云端或本地 vLLM)
        from openai import OpenAI
        client = OpenAI(api_key=os.environ["JUDGE_API_KEY"],
                        base_url=os.environ.get("JUDGE_BASE_URL", "https://api.openai.com/v1"))
        resp = client.chat.completions.create(
            model=os.environ.get("JUDGE_MODEL", "gpt-4o-mini"),
            messages=[{"role": "system", "content": "你是严谨的评测裁判,只按评分标准打分。"},
                      {"role": "user", "content": prompt}], temperature=0)
        return resp.choices[0].message.content
    raise SystemExit("未设置 JUDGE_API_KEY。可先用 --dry-run 预览 prompt,"
                     "或本地起 vLLM/Ollama 兼容服务后设置 JUDGE_BASE_URL。")

def parse_score(text):
    m = re.search(r"\\{.*\\}", text, re.S)          # 容忍 JSON 前后出现多余文字
    if not m:
        raise ValueError(f"裁判未输出 JSON:{text[:80]}")
    j = json.loads(m.group())
    if not 1 <= j["score"] <= 5:
        raise ValueError(f"分数越界:{j}")
    return j["score"], j["reason"]

def cohen_kappa(pairs):
    n = len(pairs)
    po = sum(a == b for a, b in pairs) / n
    ca, cb = Counter(a for a, _ in pairs), Counter(b for _, b in pairs)
    pe = sum(ca[k] * cb[k] for k in set(ca) | set(cb)) / (n * n)
    return (po - pe) / (1 - pe) if pe < 1 else 1.0

def main():
    if "--dry-run" in sys.argv:
        print(build_prompt(load_rows()[0])); return
    judged = []
    for r in load_rows():
        score, reason = parse_score(call_judge(build_prompt(r)))
        judged.append({"id": r["id"], "score": score, "reason": reason})
        print(f"{r['id']}: {score} 分 — {reason[:60]}")
    Path("eval/judge_scores.jsonl").write_text(
        "\\n".join(json.dumps(x, ensure_ascii=False) for x in judged) + "\\n")
    hp = Path("eval/human_review.jsonl")
    if not hp.exists():
        print("已写入 eval/judge_scores.jsonl;未找到人工复核文件,跳过一致性统计。")
        return
    human = {json.loads(x)["id"]: json.loads(x)["human_score"]
             for x in hp.read_text().splitlines() if x.strip()}
    pairs = [(j["score"], human[j["id"]]) for j in judged if j["id"] in human]
    exact = sum(a == b for a, b in pairs) / len(pairs)
    wide = sum(abs(a - b) <= 1 for a, b in pairs) / len(pairs)
    bias = sum(a - b for a, b in pairs) / len(pairs)
    print(f"同分一致率 = {exact:.0%};宽一致率(±1) = {wide:.0%};"
          f"裁判均值 − 人工均值 = {bias:+.2f};Kappa = {cohen_kappa(pairs):.2f}"
          f"({len(pairs)} 条)")

if __name__ == "__main__":
    main()
\`\`\`

Three implementation details matter. The parser uses greedy brace matching from the first opening brace to the last closing brace before \`json.loads\`; an out-of-range score raises an error rather than being clamped, because clamping would hide a rubric violation; and \`cohen_kappa\` returns 1.0 when the chance rate approaches 1, avoiding division by zero. A report must state the judge model, rubric version, agreement, kappa, and bias direction. Low kappa with near-zero mean bias points to rubric ambiguity, while leniency is addressed first through anchors and calibration examples.

## Key points

- Model judges cover semantic dimensions that programmatic metrics cannot, provided the judge is clearly stronger than the model under test and the reason quotes the answer.
- Absolute scoring depends on a frozen, versioned rubric; pairwise comparison depends on order-swapped re-evaluation; each answers a different question.
- Position, verbosity, self-preference, and format sensitivity are fixed-direction biases that process controls can suppress but not remove by adding samples.
- Report exact agreement, wide agreement, and Cohen's kappa together; 0.60 is the engineering threshold, and kappa is unstable at small sample sizes.
- On bias, repair the rubric and calibration examples before replacing the judge model.
`;export{e as default};
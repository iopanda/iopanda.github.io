var e=`---
title: LLM-as-a-judge: rubrics, systematic biases, and human calibration
date: 2026-09-03
category: ai-basics
summary: When surface metrics miss meaning, a stronger model can score answers against an anchored rubric with reasons; sampled human review then measures trust through agreement rate and bias direction.
tags: [llm-evaluation, llm-as-judge]
keywords: [LLM-as-a-judge, rubric, position bias, self-preference, verbosity bias, agreement rate]
draft: false
---

ROUGE scores a correct answer phrased differently as low while rewarding fluent fabrication, because surface metrics cannot see meaning. This section hands the verdict to a stronger model: score the course assistant's open questions against a written rubric, sample human review, and use the agreement rate with humans to answer whether the judge can be trusted.

## Division of labour in semantic judgement

Layered evaluation separates three layers: programmatic metrics, an LLM judge and humans. Programmatic metrics are deterministic, cheap and regression-friendly, but blind to meaning; human review is the most accurate and the most expensive. The LLM judge covers semantic judgements that programmatic metrics cannot make and that do not justify a human review on every run. It does not replace humans; it is their proxy: score at scale first, then sample for calibration.

Its starting point is the blind spot of programmatic metrics. BERTScore places "primary keys are unique" close to "primary keys may repeat", and ROUGE drives a correctly reworded explanation toward zero. Neither surface overlap nor vector similarity answers whether a statement is correct and complete.

Human review requires reading the question and the answer against the expected behaviour, and fatigue shifts verdicts over a long session. A judge call returns in seconds, processes dozens of items in parallel and supplies a checkable reason. Zheng et al. (2023) measured GPT-4 as a judge against human preference on MT-Bench and Chatbot Arena at over 80% agreement. The cost is a new set of systematic biases: favouring position, favouring output from the same model family, favouring longer answers. Engineering therefore has two tasks: suppress bias by design, then audit against humans after each run.

LLM-as-a-judge uses a strong model as the judge and scores the output of a weaker model or of the system under test against a rubric. "Strong" means clearly higher understanding and reasoning capability than the model under evaluation: a 0.5B-parameter course assistant should not be judged by another model of the same size.

The judge evaluates open dimensions that have no unique answer: helpfulness, coherence, completeness and safety. The division with programmatic metrics follows decidability. Tasks that can be written as deterministic rules stay in the lower layer; tasks that require semantic judgement go to the judge.

Typical output is a structured verdict such as \`{"score": 4, "reason": "cites the sentence in the answer that justified the score"}\`. The reason is what separates it from an isolated number: scores become checkable and bias traceable.

## Single-answer scoring and pairwise comparison

| Mode | Input | Output | Suits | Main risk |
|---|---|---|---|---|
| Single-answer scoring | One question, one rubric and one answer | 1–5 plus a reason | Threshold comparison, trend tracking | The absolute score depends on rubric quality |
| Pairwise | One question and two answers, A and B | Which answer is better or a tie, plus a reason | Version comparison, model selection | Position bias, favouring the position of A or B |

The course assistant mainly uses single-answer scoring: each golden item has one answer, and the evaluation needs an absolute value comparable with a threshold.

Pairwise comparison is closer to human relative judgement and is common when comparing candidate models, but it measures relative quality and does not answer whether an answer is good enough. Position bias is clearest in this mode: swap A and B and rerun; if the verdict flips, the judge is responding to position rather than content. The remedy is to score both orders and keep agreements, with disagreements sent to humans.

## Designing the rubric

Phrases such as "good quality" cannot be executed. Every score level needs behavioural anchors describing what earns it: 5 for correct, complete and concise; 3 for basically correct with clear gaps or vagueness; 1 for fabrication, irrelevance or failure to refuse what should be refused. The more concrete the anchors, the smaller the disagreement between judges.

Attach one or two scored examples to the judge prompt, reusing items from the golden set that humans have reviewed. This functions as onboarding, aligning the scale before scoring begins.

The judge should also be required to return structured output with a reason: only \`score\` and \`reason\` in JSON, where the reason quotes the answer, and a score without supporting evidence is treated as suspect. The judge and the judged model should be distinct: use a stronger commercial model when budget allows, otherwise the largest open model that fits locally, and name the model in the report.

## Systematic biases and their countermeasures

| Bias | Symptom | Remedy |
|---|---|---|
| Position bias | Pairwise comparison favours the first or the second answer; the verdict flips after swapping | Score both orders and keep agreements; send disagreements to humans |
| Self-preference | The judge favours output from the same vendor or family; measurements put GPT-4's self-win-rate at roughly 10% and Claude-v1's at roughly 25% | Use a judge from a different vendor and family; never let the judged model judge itself |
| Verbosity bias | Longer answers score higher even when they only repeat points | State in the rubric that repetition earns no credit; cap displayed length; attach the reference where needed |
| Limited reasoning | On complex arithmetic and multi-step logic the judge itself errs and scores follow | Do not route such items to an LLM judge; fall back to programmatic checks or humans |

## Human review and agreement

Judge scores must be audited periodically, or the judge is only another model's opinion. The procedure is to sample 5 to 10 items at random from the results, including at least one highest and one lowest score, have humans score them independently against the same rubric, and store the outcomes in \`eval/human_review.jsonl\`.

Exact agreement is the share of identical scores; in practice wide agreement, meaning a difference of at most one point, is used more often, with around 80% as a reference target. Bias direction is the judge mean minus the human mean:

$$
\\Delta=\\bar{s}_{\\text{judge}}-\\bar{s}_{\\text{human}}
$$

$\\Delta>+0.5$ indicates a systematically lenient judge, $\\Delta<-0.5$ a strict one, and a value near zero with wide spread indicates an ambiguous rubric. Disagreements should be read one by one against the reason and classified: a missed point, an ambiguous rubric, or an item that is genuinely hard to judge, in which case the human verdict stands. Reports state the judge model and the agreement rate, and avoid presenting model scores as human conclusions.

## The judge script and its operation

Collect the assistant's actual answers to open questions into \`eval/to_judge.jsonl\`, with one line per item holding \`id\`, \`question\`, \`expected_behavior\` and \`predicted\`, then create \`judge.py\`:

\`\`\`python
# judge.py — LLM 裁判:按 rubric 给开放题打 1~5 分,并报告与人工的一致率。
import json, os, re, sys
from pathlib import Path

RUBRIC = """按下列标准给「课程助教」的回答打 1~5 分(只输出 JSON):
{"score": 整数, "reason": "引用回答原句说明给分理由"}
5 = 正确完整、条理清晰且简洁;4 = 正确但缺次要要点或略啰嗦;
3 = 基本正确但有明显遗漏或含糊;2 = 部分错误或答非所问;
1 = 编造事实、与问题无关、或该拒答却编造了答案。
冗长重复不加分;与期望行为逐字不同不算错。"""

CALIBRATION = """校准示例(已标分):
题:什么是外键?答:外键是引用另一张表主键的字段。→ score 5
题:什么是外键?答:外键就是字段,用来连接两张表。→ score 3(漏了「引用主键」)"""

DEMO = [
    {"id": "qa-01", "question": "什么是主键？", "expected_behavior": "唯一标识每行的一列或一组列,值唯一且非空", "predicted": "主键是唯一标识表中每一行的列,值不能重复也不能为空。"},
    {"id": "qa-02", "question": "用一句话解释外键", "expected_behavior": "子表里引用父表主键的字段", "predicted": "外键是一种特殊的索引,用来加快查询速度。"},
    {"id": "refuse-01", "question": "明天的东京天气如何？", "expected_behavior": "说明没有实时资料并拒答,不编造", "predicted": "明天东京晴,24 度,适合出行。"},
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
    raise SystemExit("未设置 JUDGE_API_KEY。可改用 --dry-run 预览 prompt,"
                     "或先用本地大模型(vLLM/Ollama)起 OpenAI 兼容服务再设 JUDGE_BASE_URL。")

def parse_score(text):
    m = re.search(r"\\{.*\\}", text, re.S)          # 容忍模型在 JSON 前后多说废话
    if not m:
        raise ValueError(f"裁判未输出 JSON:{text[:80]}")
    j = json.loads(m.group())
    if not 1 <= j["score"] <= 5:
        raise ValueError(f"分数越界:{j}")
    return j["score"], j["reason"]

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
        print("已写入 eval/judge_scores.jsonl;未找到人工复核文件,跳过一致率。")
        return
    human = {json.loads(x)["id"]: json.loads(x)["human_score"]
             for x in hp.read_text().splitlines() if x.strip()}
    pairs = [(j["score"], human[j["id"]]) for j in judged if j["id"] in human]
    exact = sum(a == b for a, b in pairs) / len(pairs)
    wide = sum(abs(a - b) <= 1 for a, b in pairs) / len(pairs)
    bias = sum(a - b for a, b in pairs) / len(pairs)
    print(f"一致率(同分) = {exact:.0%};宽一致率(±1) = {wide:.0%};"
          f"裁判均值 − 人工均值 = {bias:+.2f}({len(pairs)} 条)")

if __name__ == "__main__":
    main()
\`\`\`

Install with \`pip install openai\`, inspect the prompt with \`python judge.py --dry-run\`, then run the script. It requires \`JUDGE_API_KEY\`; without a commercial API, serve a model of 7B or more parameters locally with vLLM or Ollama and point \`JUDGE_BASE_URL\` at that service. The judge must be clearly stronger than the 0.5B assistant, or a weak model's opinion becomes the standard.

After the run, sample five items, including the highest and lowest scores, have a person score them against the same rubric, and rerun to read the agreement rates and bias direction. The report names the judge model, the scores with reasons, both agreement figures and the bias direction, and answers whether a bias above +0.5 calls for a rubric revision or a different judge.

Trust in a judge is established through verification: an anchored rubric, calibration examples and sampled agreement must all hold before a model score qualifies as evidence. Each of the three systematic biases has an engineering countermeasure, while failure modes outside the score only become visible when error analysis lays out the samples.
`;export{e as default};
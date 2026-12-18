var e=`---
title: LLM 作为裁判：评分标准、系统性偏差与人工校准
date: 2026-09-03
category: ai-basics
summary: 词面指标无法判断语义时，可让更强的模型按锚点化评分标准打分并附理由，再抽样人工复核，以一致率与偏差方向衡量裁判的可信度。
tags: [llm-evaluation, llm-as-judge]
keywords: [LLM 裁判, 评分标准, 位置偏差, 自我偏好, 冗长偏差, 一致率]
draft: false
---

ROUGE 会把"用词正确但表述不同"的答案打低分，却可能给"流畅但纯属编造"的回答打高分，词面指标量不出语义。本节将判定环节交给更强的模型：按一份写死的评分标准（rubric）为课程助教的开放题逐条打分，再抽样人工复核，并用与人工的一致率回答这个裁判是否可信。

## 语义判定的分工

分层评测把判定分为三层：程序化指标、LLM 裁判与人工。程序化指标确定、便宜、可回归，却看不懂语义；人工最准确，成本也最高。LLM 裁判承担的是程序化指标判不了、又不必每次请人的语义判断。它不取代人工，而是人工的代理：先规模化打分，再抽样复核校准。

它的起点是程序化指标的盲区。BERTScore 看来"主键唯一"与"主键可重复"距离很近，ROUGE 会把换了说法的正确解释压到接近零分；词面与向量相似都无法回答"这句话对不对、全不全"。

人工评测需要读题、读答并对照期望行为，审阅时间一长还会出现疲劳漂移；裁判调用一次在数秒内返回，可并行处理数十条，并给出可复核的理由。Zheng 等（2023）在 MT-Bench 与 Chatbot Arena 上测得，GPT-4 裁判与人工偏好的一致率超过 80%。代价是新的系统性偏差：偏向位置、偏向同源输出、偏向更长的答案。因此工程重点有两项：设计阶段压制偏差，运行之后用人工核对。

LLM as a judge 使用强模型作为裁判，按评分标准评价弱模型或被评对象的输出。"强"指理解与推理能力明显高于被评模型：0.5B 参数的课程助教不应由另一个同等规模的模型来裁判。

它评价的是没有唯一答案的开放维度：帮助性、连贯性、完整性与安全性。与程序化指标的分工可以按可判定性划分：能写成确定性规则的任务留在底层，需要语义判断的任务交给裁判。

典型输出是结构化结论，例如 \`{"score": 4, "reason": "引用了回答中的具体句子说明给分依据"}\`。理由使分数可复核、偏差可追溯，是它区别于孤立数字的关键。

## 单题打分与成对比较

| 判法 | 输入 | 输出 | 适用场景 | 主要风险 |
|---|---|---|---|---|
| 单题打分（single-answer scoring） | 一道题、评分标准与一个回答 | 1 至 5 分及理由 | 与阈值比较、观察趋势 | 分数的绝对值依赖评分标准质量 |
| 成对比较（pairwise） | 一道题与两个回答 A、B | 判断哪一方更好或平局，并给出理由 | 版本对比、模型选型 | 位置偏差，即偏爱 A 或 B 所对应的位置 |

课程助教评测主要使用单题打分：黄金样本的每条题目只有一个回答，评测需要能与阈值比较的绝对值。

成对比较更接近人的相对判断，常用于候选模型之间的比较，但它测出的是相对优劣，不回答"是否足够好"。位置偏差在这一模式下最明显：交换 A、B 顺序后重新评价，若结论随之翻转，说明裁判在依据位置而非内容作判断。缓解方式是两种顺序各评一次并取一致结论，不一致的样本交人工处理。

## 评分标准的设计

"质量好"一类表述无法执行。每一档都要写入行为锚点，说明看到什么给几分：5 分为正确、要点完整且简洁；3 分为基本正确但有明显遗漏或含糊；1 分为编造、答非所问或该拒未拒。锚点越具体，不同裁判之间的分歧越小。

在裁判提示词中附上一到两条已标分样例，可复用黄金样本中人工审阅过的题目，作用相当于上岗培训，使裁判先对齐尺度再开始评分。

裁判还应被要求输出结构化结果并写出理由：仅输出 JSON 中的 score 与 reason，reason 引用回答原句，无法给出依据的分数默认可疑。裁判与被评模型应尽量不同：预算允许时选用更强的商用模型，否则使用本地能载入的最大开源模型，并在报告中注明型号。

## 系统性偏差与缓解

| 偏差 | 表现 | 缓解 |
|---|---|---|
| 位置偏差（position bias） | 成对比较中倾向选择第一个或后一个答案，换序后结论翻转 | 两种顺序各评一次并取一致结论，不一致样本交人工 |
| 自我偏好（self-preference） | 裁判偏爱同厂商、同系列的模型输出；实测 GPT-4 裁判给自己约高 10% 的胜率，Claude-v1 约高 25% | 裁判与被评模型来自不同厂商与系列，不让被评模型评判自身 |
| 冗长偏差（verbosity bias） | 更长的回答得分更高，即使只是重复要点 | 评分标准写明冗长重复不加分，限制展示长度，必要时附参考答案 |
| 推理能力有限（limited reasoning） | 复杂计算与多步逻辑题中裁判自身也会算错，分数随之错误 | 此类题目不交给 LLM 裁判，退回程序化校验或人工 |

## 人工复核与一致率

裁判分数必须周期性接受人工校验，否则它只是另一个模型的意见。流程是从结果中随机抽取 5 至 10 条，包含最高分与最低分各至少一条，由人工按同一份评分标准独立打分，结果存入 \`eval/human_review.jsonl\`。

一致率是同分比例；实务中更常用宽一致率，即相差不超过 1 分视为一致，目标参考值为 80% 左右。偏差方向取裁判平均分减人工平均分：

$$
\\Delta=\\bar{s}_{\\text{judge}}-\\bar{s}_{\\text{human}}
$$

$\\Delta>+0.5$ 说明裁判系统性偏松，$\\Delta<-0.5$ 说明偏严，接近 0 而分散较大则说明评分标准模糊。不一致的样本应逐条阅读 reason 并归类：裁判漏看要点、评分标准存在歧义，或题目本身难以判定，最后一种以人工结论为准。报告应写明裁判型号与一致率，避免将模型给出的分数表述为人工结论。

## 裁判脚本与运行

先将课程助教对开放题的实际回答收集为 \`eval/to_judge.jsonl\`，每行含 \`id\`、\`question\`、\`expected_behavior\` 与 \`predicted\`，再创建 \`judge.py\`：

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

执行 \`pip install openai\`，先用 \`python judge.py --dry-run\` 检查提示词，再正式运行。运行前需设置 \`JUDGE_API_KEY\`；没有商用 API 时，可在本地用 vLLM 或 Ollama 部署 7B 以上的开源模型，并将 \`JUDGE_BASE_URL\` 指向该服务。裁判必须明显强于被评的 0.5B 助教，否则等于把弱模型的意见当作标准。

运行后再抽取五条（含最高分与最低分）由人工按同一份评分标准打分，重跑程序读取一致率与偏差方向。报告应写明裁判型号、分数与理由、两种一致率以及偏差方向，并能回答偏差大于 +0.5 时应先修改评分标准还是先更换裁判。

裁判可信度需要通过核验建立：锚点化的评分标准、校准样例与抽检一致率同时成立，模型给出的分数才具备证据资格。三种系统性偏差各有工程对策，而分数之外的失败模式，需要错误分析将样本展开之后才能看见。
`;export{e as default};
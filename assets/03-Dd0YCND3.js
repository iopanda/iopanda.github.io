var e=`---
title: 程序化指标：分类、生成与结构化输出的判定边界
date: 2026-10-30
category: ai-basics
summary: 程序化指标以确定性函数评估分类、生成与结构化输出，其适用性由输出形态决定，每个分数都伴随明确的盲点。
tags: [evaluation]
keywords: [程序化指标, 混淆矩阵, ROUGE, BLEU, BERTScore]
draft: false
---

黄金数据集确定了标准答案的来源，随后的问题是如何判断一次改动让模型变好还是变坏。30 条题集的人工评审一轮约需一小时，提示词一天修改三次时，评审开销会超过开发本身；同一输出在不同时间被同一评审判为通过与不通过的情况也并不罕见。程序化指标把判定交给确定性代码，使每次提交都能在毫秒级获得可复现的分数。

程序化指标是一个确定性函数：输入为模型输出、黄金集中的参考和任务定义，同一输入总得到同一结果，不依赖执行者的主观状态。这一定义带来两项工程约束：评测脚本纳入版本控制，分词器与依赖库的版本随结果一起记录。它的成本低、延迟低、可复现，因此适合嵌入持续集成，每次提交重跑并与基线比较，分数下降即阻止合并。

## 程序化指标的定义与适用对象

指标的选择由输出形态决定，与任务主题无关。同一课程助教在回答主键性质时输出选项，在解释外键时输出段落，在要求列要点时输出结构化的 JSON 对象，三种形态对应完全不同的判定方法。分类任务以准确率、精确率、召回率与 F1 度量判定与标注的一致性；生成任务以 ROUGE、BLEU 或 BERTScore 度量输出与参考的相似度；结构化任务以 JSON 校验通过率与字段级一致率度量格式与字段。

三类指标的可信度依次递减。分类判定是离散的，可与标注逐条核对；生成指标以"相似"代理"正确"，系统性地遗漏语义等价与事实错误；结构化校验精确但只覆盖格式。程序化指标位于三层评分架构的底层，承担全部回归流量，判不了的语义问题上抛给模型裁判与人工复核。

## 分类任务：分母决定指标的含义

分类任务的每次判定只有两种结果：与标注一致，或不一致。以拒答任务为例，模型判定为拒答且真实应当拒答记为 TP，模型误拒正常问题记为 FP，模型漏拒应拒答内容记为 FN，正确回答记为 TN。四个计数推出常用指标：

\`\`\`text
准确率  Accuracy  = (TP + TN) / (TP + FP + FN + TN)
精确率  Precision = TP / (TP + FP)
召回率  Recall    = TP / (TP + FN)
F1      = 2 · P · R / (P + R)
\`\`\`

精确率的分母是模型判为正类的数量，回答"模型说拒答时有多少确实该拒"；召回率的分母是真实正类数量，回答"该拒答的守住了多少"。F1 是两者的调和平均，会被较小值拉低，因此对偏斜敏感。错误代价通常不对称：拒答任务中的漏拒会把不该给出的内容完整输出，构成单次事故；误拒只是体验下降，用户重新提问即可。这类任务的主指标应为召回率，阈值设在接近 1 的位置，再单独监控 FP 比例以控制误伤。

准确率的欺骗性可以用一组数字说明。黄金集共 20 条，其中 18 条为常规问题、2 条应当拒答。模型答对全部常规问题，同时对两条应当拒答的题目照常作答。TP = 0、FN = 2、FP = 0、TN = 18，准确率为 18/20 = 0.90，看起来接近达标，但最危险的一类错误一条也没有守住。拒答类 F1 为 0，常规类 F1 为 1，宏平均 F1 为 0.50。因此，当类别比例偏离 1:1 超过约 3:1 时，准确率只能作为辅助信息，主指标应改为少数类的精确率、召回率与 F1，或宏平均 F1。某一类的预测数为零时，精确率的分母为零，程序须约定返回 0.0 而非 NaN。

## 生成任务：三种相似度代理

生成任务没有唯一答案。"解释外键"可以表述为"引用另一张表主键的字段"，也可以表述为"用于建立表间关联、指向父表主键列的属性"，事实等价而词面重合很低。无法逐字比对，生成指标只能度量输出与参考之间的相似度，区别在于比较的对象不同。ROUGE 由 Lin 于 2004 年提出，以召回为骨架，统计参考中的 n-gram 有多少被输出覆盖；ROUGE-L 基于最长公共子序列，不要求连续匹配，只要求相对顺序一致，对插入语和语序调整更宽容。BLEU 由 Papineni 等人于 2002 年提出，方向相反，统计输出中的 n-gram 有多少出现在参考中，并对过短的输出施加长度惩罚；1 至 4 元组精确率取几何平均，任一阶为零则总分为零，短句因此格外脆弱。BERTScore 改用预训练编码器的上下文向量，为输出中的每个 token 在参考中寻找余弦相似度最高的 token，再平均得到精确率，反向匹配得到召回率，因此同义改写能获得分数。

| 指标 | 度量对象 | 方向 | 适用任务 | 主要盲点 |
|---|---|---|---|---|
| ROUGE | n-gram 重合、LCS | 召回 | 文摘、要点覆盖 | 只认词面，同义改写被低估 |
| BLEU | n-gram 精确率加长度惩罚 | 精确 | 机器翻译、受限生成 | 短句脆弱，改写被罚 |
| BERTScore | 上下文向量余弦相似度 | 精确与召回 | 开放问答的语义接近度 | 相似不等于正确，需运行编码器 |

三者的盲点位置不同，根源相同：都以"与参考相似"代理"正确"，而参考答案只是正确答案集合中的一个点。解释完全正确但用词不同的回答，ROUGE-L 可以接近 0；把外键说成"可以为空"，只要复用参考中的词，反而可能得到 0.6。假阴性与假阳性方向相反却来自同一机制。准备多条参考并取最大值，只能降低对单一措辞的敏感，不能消除这一缺口。

## 结构化输出：解析、字段与类型

提示词要求以 JSON 输出时，判分对象从内容转为结构。合格校验依次通过三关：\`json.loads\` 不抛出异常；约定的必需键全部存在；字段类型符合约定，例如字符串数组不得填入数字。任一关不通过，即计为不通过。这类判定完全机械，最适合程序化处理，也最容易因实现草率产生偏差。

只报告二值通过率会丢失梯度。要定位失败位置，可以使用三种粒度：单值比对适合枚举字段；集合比对与顺序无关，适合要点列表；部分计分按通过字段数占总字段数的比例给分，使"两个要点正确"与"全部错误"可区分。JSON 校验保证格式合规，不保证内容正确：字段齐全、类型正确的对象仍可能在事实上全错。因此 JSON 通过率属于格式合规率，与依据正确率是两个维度，汇报时应分开呈现。

## 实现与案例分析

下列脚本对黄金集输出四类结果：分类题准确率、拒答类的精确率、召回率与 F1、短答题的 ROUGE-L、JSON 题通过率，并在结尾打印指标盲点说明。依赖为 \`rouge-score\` 与可选的 \`jieba\`。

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

两处实现细节对应两个高频故障。\`rouge-score\` 的默认分词器只保留字母和数字，中文会被整体丢弃，导致 ROUGE-L 恒为 0，\`ZhTokenizer\` 因此重写 \`tokenize\` 以接收 jieba 的切分结果；分母为零时精确率与召回率返回 0.0，避免 NaN 扩散到汇总值。依赖顺序同样重要，必须先分词再计算，顺序颠倒会使自定义分词器失效且不报错。

在 60 条样例上运行可以得到三类互相矛盾的结论。30 条分类题中判对 27 条；6 条应当拒答的题目中拒了 4 条，24 条正常题目中误拒 1 条，于是精确率 0.80、召回率 0.667、F1 0.727、准确率 0.90。只看准确率与达标线相差 10 个百分点；按召回率看，每六条应拒答题目漏掉一条。20 条短答题的 ROUGE-L 均值为 0.41，两个方向的偏差互相抵消：三条事实正确但换用说法的回答得 0.18、0.22、0.25，两条把"外键可以为空"写成"不可为空"的回答因复用术语得 0.63、0.58。10 条 JSON 题中 8 条可解析、6 条合格，通过率 0.60 背后是四种缺陷：一条缺少右括号，一条把数组写成字符串，两条把元素填成数字。每个失败都指向一处可修改的提示词。

最隐蔽的错误是指标口径漂移。分词器版本、大小写处理或停用词表的任何变动都会改变分数，却不留痕迹。同一模型两轮相差三个百分点时，无法判断是模型改动还是分词器升级。把脚本、依赖锁定文件与数据集哈希随结果一起保存，分数才能追溯到产生它的环境。

## 要点

- 程序化指标是确定性函数，价值在于低成本、低延迟的回归比较，不保证分数衡量了所关心的质量。
- 分类指标的含义由分母决定；类别不平衡时准确率会被多数类灌满，应以少数类 P/R/F1 或宏平均 F1 为主。
- 生成类指标以相似度代理正确性，ROUGE、BLEU 与 BERTScore 的盲点分别位于词面、长度与事实性，任何单一分数都不足以支撑结论。
- JSON 校验属于格式合规率，与内容正确率分开报告；每个指标应附带说明它不能证明什么。
`;export{e as default};
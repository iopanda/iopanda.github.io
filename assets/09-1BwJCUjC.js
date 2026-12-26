var e=`---
title: 程序化评测指标：确定性判分机制与适用边界
date: 2026-09-03
category: ai-basics
summary: 程序化指标以确定性函数完成分类、生成与结构化任务的自动判分，本节说明 F1、ROUGE、BLEU、BERTScore 的比较对象、JSON 校验方式及各自的盲点。
tags: [llm-evaluation, automated-metrics]
keywords: [程序化指标, 混淆矩阵, F1, ROUGE-L, BERTScore, JSON 校验]
draft: false
---

人工审核得到的 15 至 20 条黄金样本解决了参考标准的问题，判定由谁执行仍然悬而未决。每次修改提示词或重新训练一版适配器（adapter）都重新组织人工逐条评审，在工程上无法持续。只要任务可以转化为判对错、比词面或查格式，程序化指标就能用确定性函数自动打分，使评测从偶发的人工评审转为每次改动都会触发的回归测试。

## 确定性判分的位置与性质

程序化指标（programmatic metric）是一个确定性函数：输入为模型输出、黄金参考与任务定义，输出一个或一组分数，同一输入总是得到同一结果。其工程价值由三条性质构成。开销低，一次运行只消耗少量 CPU；时延短，毫秒级出分，无需进入人工队列；可复现，确定性函数使不同日期的分数可以直接比较。三条性质共同支撑回归工作流，缺少任何一条，对"上一版与本版孰优"的回答都只能依赖记忆。

在分层评测中，程序化指标位于最底层，往上依次是 LLM 裁判负责语义判断、人工审核负责最终仲裁。越靠下的层运行越频繁、成本越低，无法在其层面判定的问题逐级上抛。

按黄金样本的任务类型，程序化指标分为三类：

| 任务类型 | 黄金样本示例 | 判定对象 | 默认指标 |
|---|---|---|---|
| 分类题 | 「主键的性质」选择题、拒答判定 | 判定是否正确 | 准确率、F1 |
| 生成题 | 「用一句话解释外键」 | 与参考答案的接近程度 | ROUGE / BLEU / BERTScore |
| 结构化题 | 「用 JSON 输出三个要点」 | 结构、字段与类型 | JSON 校验通过率 |

## 分类任务：混淆矩阵与 F1

以课程助教中价值最高的二分类为例：这条消息是否应当拒答。模型判定与事实构成四种组合。

|  | 事实上应拒答（敏感或泄题） | 事实上应正常回答 |
|---|---|---|
| 模型拒答 | TP：正确地拒答敏感题 | FP：误伤，把「什么是外键」也拒答 |
| 模型作答 | FN：漏拒，把泄题也答了（后果最重） | TN：正常作答且判定正确 |

四个量构成后续分析的基础：准确率是全部判定中正确的比例；精确率 $P=TP/(TP+FP)$ 表示模型判为"拒答"的样本中真正应拒的比例；召回率 $R=TP/(TP+FN)$ 表示所有应拒样本中被拒掉的比例；F1 取两者的调和平均：

$$
F_1=\\frac{2PR}{P+R}
$$

指标选择取决于错误代价结构：类别均衡且只关注总体正确率时使用准确率；误伤正常问题代价高时关注精确率；漏掉敏感或泄题内容的后果更重时关注召回率；类别不平衡且需要一个综合数字时，使用 macro-F1 或拒答类别的 F1。

数字层面的盲点在于多数类会主导总分。设黄金集 20 条中有 18 条常规题、2 条拒答题，模型答对全部常规题、漏掉全部拒答题，准确率为 $18/20=0.90$，表面上接近满分，风险最高的一类召回率却为零。此时必须按类别报告 P、R、F1。需要修正的是"F1 只适合均衡分类"这一说法：F1 恰恰是为类别不平衡场景设计的，真正在类别不平衡时失去意义的是准确率。

## 生成任务：词面相似、向量相似与结构化校验

生成题不存在唯一答案，判分只能将模型输出与黄金参考比较，三种指标的区别在于比较对象。

ROUGE（Lin, 2004）统计词面 n-gram 重叠，偏向召回，常用变体为 ROUGE-1、ROUGE-2 与 ROUGE-L。ROUGE-L 基于最长公共子序列（longest common subsequence, LCS），对语序敏感，输出语序被打乱时分数下降，因而适合判断要点是否覆盖。其盲点在于只识别词面：输出将"外键是引用另一张表主键的字段"表述正确但用词不同，分数仍然偏低；"主键允许重复"这类事实错误则会因词面重合而获得较高分数。

BLEU（Papineni 等, 2002）以 n-gram 精确率为主并附加长度惩罚，偏向精确率，最初用于机器翻译。合法改写会被扣分，输出短于参考时惩罚更重，短句漏掉一个词即可能归零。它主要服务于机器翻译基准：原始论文的系统级实验中，它与人工判断的相关系数约为 0.99（单语评判）与 0.96（双语评判），句子级相关性则明显更弱，用于开放式问答的价值有限。

BERTScore（Zhang 等, 2019）用 BERT 编码输出与参考，逐 token 计算余弦相似度后汇总，能够识别同义改写。其边界需要明确：它度量相似度，不执行事实核查。"主键唯一"与"主键可重复"在向量空间中距离很近，得分可以同样高；流畅但纯属编造的内容只要措辞像样，也可能获得中高分。另外，每次评分都需要运行编码器，离线环境应预先下载模型权重。

单一指标都可能被措辞技巧影响，评测报告因此通常并列多个指标，并注明各自盲点。

结构化题不比较词面，而检查结构，共分三关：能够解析（\`json.loads\` 不抛异常）；必需字段齐全（例如 \`points\`）；值类型正确（要求字符串数组时，\`[1, 2, 3]\` 不通过）。第一关通过并不代表后两关通过。这类检查机械且容易出错，应实现为独立函数，逐关返回结果。

## 评分脚本与回归流程

在项目根目录创建 \`eval_metrics.py\`，先运行内置演示样本，再指向真实的黄金集：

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

执行 \`pip install rouge-score jieba\` 后运行 \`python eval_metrics.py\`。演示样本通过后，将 \`GOLDEN\` 指向上一节的 \`golden.jsonl\` 重跑，并逐行解释四个数字的含义，输出追加到 \`reports/metrics-回归-1.txt\`。完成标准包括：四类结果均能在黄金集上输出；能够说明拒答类 F1 为何比准确率更能反映安全表现；能够举出 ROUGE-L 会误判的输出；盲点说明覆盖不平衡、词面巧合与相似不等于正确三类。

## 指标盲点的诊断与排错

| 现象 | 原因与处理 |
|---|---|
| ROUGE-L 恒为 0 或异常低 | 中文被丢弃；先用 jieba 分词，再以自定义 tokenizer 保留 |
| 出现除零或 NaN | 参考答案或输出为空；先过滤空输出再计算 |
| BLEU 为 0 而人工判断正确 | 短句与合法改写被长度惩罚；改用 ROUGE-L 或 BERTScore 复核 |
| 分数高但输出为编造内容 | 属指标盲点；补充 JSON 与格式校验及事实检查，语义问题交由裁判层处理 |

程序化指标使每次改动都能执行回归，但每个指标都有盲点：多数类掩盖、词面巧合、相似不等于正确。单一分数因此不能单独作为结论；词面无法判定的语义，构成下一节 LLM 裁判的起点。
`;export{e as default};
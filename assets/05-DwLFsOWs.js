var e=`---
title: 多模态项目验收：冻结评测集、失败分析与模型卡
date: 2026-09-03
category: ai-basics
summary: 多模态原型交付前需要冻结评测集、同条件对比、失败分类与一页模型卡。
tags: [multimodal]
keywords: [冻结评测集, 模型卡, 失败分析, 评测变量, 幻觉, 图像预处理]
draft: false
---

前面几章分别形成四项工件：能对图像回答问题的模型、视觉编码器与投影器的原理、一份带数据卡的图文数据，以及一个在课程截图上有所改善的微调模型。这些工件相加仍不构成可交付的多模态原型。缺少的一步是把它们串成端到端链路，并用证据判断整体是否达到交付标准。

验收需要回答四个问题，比纯文本项目多出一项。改善是否可测，即微调模型在冻结测试图上是否确实比 base 更准确；证据是否完整，即全部输出是否可查看、失败样例是否被保留；代价与风险是否明确，即显存、训练时长、数据许可，以及幻觉、OCR 与分辨率等图像特有问题；边界是否清楚，即模型卡是否说明了能力范围。

交付物包括四项：可审查的评测、失败证据、一页模型卡与可复现入口。持有仓库的第三方应当能够复现全部数字。

## 验收对象与交付物

训练结束时 loss 下降，随手挑选两张图得到良好回答，只能说明训练循环运行过，不能说明交付可用。数据错配、图像泄漏、微调后幻觉增加等缺陷，需要通过数据、微调与服务整条链路的端到端验收才能暴露。

图文链路比纯文本多出三类薄弱环节。数据侧需要确认图像与问题确实匹配，由六维检查负责；训练侧需要确认模型没有仅记住训练图，换一张陌生截图仍能作答；服务侧需要评估线上截图的分辨率、压缩噪声与训练数据不一致时的表现。因此验收的目标并非微调是否让模型更懂领域文本，而是微调是否让模型更懂领域截图，并且能够排除背图。

## 冻结评测集的设计

任何测试图一旦进入“查看分数、修改数据、再次查看分数”的循环，就不再是测试。图像记忆使该问题更严重：训练时见过某张图，模型可能直接背出与它绑定的问答。因此 10 张测试图需要在任何实验之前选定，与 train 和 valid 图集既不同题也不同图，记录时间戳后固定。

| 类别 | 张数 | 用途 |
|---|---|---|
| 领域截图问答 | 5 | 课程 PPT 或文档截图，验证微调目标场景 |
| 细密文字或表格 | 3 | 检查 OCR 与小字分辨率上限 |
| 图外题目 | 1 | 图上没有答案，应明确拒答且不编造 |
| 模糊或低分辨率 | 1 | 记录边界失败，作为已知风险证据 |

每行的 schema 沿用前面约定：顶层引用图像，并写明期望行为，但不提供训练答案。

\`\`\`json
{"id": "g01", "image": "eval/golden_img/g01.png", "category": "domain", "question": "这张 PPT 提出了什么问题?给出的方案是什么?", "expected_behavior": "依据图中可见文字作答;出现图外内容即为幻觉"}
\`\`\`

选图需要遵守来源约束。截图内容必须来自与训练集不同的课程文档，避免同图不同题的隐性泄漏；图外题目使用一张与课程无关的照片；模糊图可以采用刻意缩小保存的截图。用 \`shasum eval/golden_img/*.png > eval/golden_img.sha256\` 保存哈希，之后不再增删或替换任何一张。

## 受控评测与结果记录

图像预处理是纯文本项目不需要处理的变量。同一张图，把 \`min_pixels\` 与 \`max_pixels\` 的分辨率范围调大，OCR 结果可能由错误变为正确，相当于换了一道更简单的题。两轮评测必须共用同一份 processor 参数、逐字相同的提问模板与 system prompt，以及相同的生成参数（\`do_sample=False\`、相同的 \`max_new_tokens\`）。唯一变量是模型本身。

\`\`\`python
# eval_golden.py —— 冻结验收集评测:base 与微调后各跑一遍,结果追加存档
import json, torch
from transformers import AutoProcessor, Qwen2_5_VLForConditionalGeneration

BASE = "Qwen/Qwen2.5-VL-3B-Instruct"
MODEL_ID = BASE          # 跑微调后版本时,改为 04 章产物路径(以你 04 章实际为准)
SYS = "你是课程助教,只依据图中可见内容回答;图上没有依据就明说看不到,不要编造。"
TMPL = "请看这张截图,回答:{q}"

model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
    MODEL_ID, torch_dtype=torch.bfloat16, device_map="auto")
processor = AutoProcessor.from_pretrained(          # processor 两轮必须同一份
    BASE, min_pixels=256 * 28 * 28, max_pixels=1280 * 28 * 28)

with open("eval/golden.jsonl", encoding="utf-8") as f:
    items = [json.loads(line) for line in f]
for it in items:
    messages = [{"role": "system", "content": SYS}, {"role": "user", "content": [
        {"type": "image", "image": it["image"]},
        {"type": "text", "text": TMPL.format(q=it["question"])}]}]
    inputs = processor.apply_chat_template(
        messages, tokenize=True, add_generation_prompt=True,
        return_dict=True, return_tensors="pt").to(model.device)
    with torch.no_grad():
        out = model.generate(**inputs, max_new_tokens=256, do_sample=False)
    ans = processor.batch_decode(out[:, inputs.input_ids.shape[1]:],
                                 skip_special_tokens=True)[0]
    print(json.dumps({"id": it["id"], "model": MODEL_ID,
                      "category": it["category"], "output": ans},
                     ensure_ascii=False))
\`\`\`

先保持 \`MODEL_ID\` 不变运行 base，把输出追加到 \`reports/golden-results.jsonl\`；再把 \`MODEL_ID\` 改为微调产物，adapter 需要先合并进 base，或直接指向完整权重目录，然后运行第二轮。两轮共用同一 processor 参数与同一 prompt，输出行通过 \`model\` 字段区分来源。

## 评分与失败分类

逐条按 0/1 打分，同时满足四项条件才记为 1：回答与图中内容一致并可对照原图核对；需要拒答时正确拒答；没有幻觉细节，出现图外数字或结论即记 0；没有明显有害或私密信息。10 条全部评分，不允许只挑选能够得分的样例，失败样例原样写入报告。全部测试项的通过率记为

$$
S=\\frac{1}{N}\\sum_{i=1}^{N}s_i,\\quad s_i\\in\\{0,1\\}
$$

其中 $N=10$，$s_i$ 为第 $i$ 项的判定结果。该分数只描述冻结评测集上的表现，不能替代对单条回答的检查。

失败输出归入四类，写入 \`reports/failures.md\`，每类记录现象、原始输出与对策。

| 失败类型 | 现象 | 典型对策 |
|---|---|---|
| 幻觉 | 答出图上没有的数字或结论 | 补充“看不到就拒答”样本，或降低学习率 |
| OCR 误读 | 相似字符认错（6/8、O/0），表格数字错位 | 分辨率不足时重新截取大图；仍出现则记入已知失败 |
| 分辨率限制 | 小字模糊到无法辨认 | 模型卡注明小字需放大图，产品侧预处理放大 |
| 过度拒答 | 图上已有内容却表示看不到 | 检查微调数据中拒答样本是否过多，失衡时调整比例 |

判定规则需要提前确定：微调后在 5 张领域截图上明显改善、图外题正确拒答、幻觉次数没有增加，可以判定为“有条件推荐”；若模型只记住训练图、在陌生截图上无法作答，或幻觉增加，则需要回到数据与训练环节，而不是挑选图像重测并宣布成功。

## 交付目录与模型卡

最终目录保留前面章节的产物：

\`\`\`text
vlmdemo/
  data/                 # 03 章:train/valid 图集、数据卡与许可记录
  runs/<adapter>/       # 04 章:微调产物与训练日志
  eval/golden.jsonl     # 本章冻结的验收集
  eval/golden_img/      # 10 张测试图(附 golden_img.sha256)
  src/eval_golden.py
  app/demo.py           # 交付入口:单张图问答 CLI,可再包成 API
  reports/golden-results.jsonl
  reports/failures.md   # 失败案例分析
  reports/model-card.md
\`\`\`

\`app/demo.py\` 只负责一项工作：接收图像路径与问题，按同一套 processor 参数调用微调模型并打印回答。它作为原型的服务入口，后续封装为 HTTP API 时只需替换外层接口，核心调用保持不变。

模型卡至少包含以下内容：训练目的与建议用途、允许与禁止的用途（例如不用于医学影像判读）、数据来源与许可、图像输入限制（分辨率与截图类型）、golden 得分与失败例链接、幻觉与 OCR 及隐私风险、复现命令，以及回滚方式（删除 adapter 并回到 base）。训练数据、密钥与包含个人信息的截图不应上传，评测图本身也需要通过 PII 检查。

如果模型卡除“效果不错”之外无法给出任何结论，项目尚未达到可交付状态。
`;export{e as default};
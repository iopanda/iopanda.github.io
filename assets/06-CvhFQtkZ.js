var e=`---
title: 预训练分词器的词表设计与 BPE 训练
date: 2026-09-02
category: ai-basics
summary: 说明分词器作为模型参数布局一部分的原因、字符与词与子词三类切分方案的取舍、特殊标记的协议作用，以及在训练集上构建 BPE 的校验方法。
tags: [model-pretraining, tokenization]
keywords: [分词器, BPE, 词表, 字节级编码, 特殊 token]
draft: false
---

模型文件、配置与分词器通常放在同一目录中，其中 \`tokenizer.json\` 很少被逐行检查，但它一旦缺失或版本不匹配，其余部件都无法正常工作。同一个整数 id 在某一词表中表示“的”，在另一词表中可能表示“模型”，而权重仍按训练时的含义解释该 id。

分词器（tokenizer）把文本切分为词元（token），再映射为整数 id，并支持反向解码。它的核心产物是词表（vocabulary），即 id 与文本片段之间的双向映射表。词表大小决定嵌入表的行数与输出层的宽度，因此分词器的选择直接影响模型结构与参数规模。

## 分词器与词表的作用

语言模型不直接处理字符串。输入必须先转换为 id 序列，再通过嵌入表查表得到向量；权重是在特定词表上训练得到的，嵌入矩阵的每一行对应一个具体词元的含义。词表因此更接近模型参数布局的一部分，而非独立的预处理词典。

用另一个分词器加载同一份权重，id 对应的文本整体错位，模型不会报错，只会生成语法流畅但语义错乱的内容。工程上的结论是：分词器文件应与权重一样被保存、版本化，并随检查点一起发布，训练与推理必须使用完全相同的文件。

## 三类切分方案的比较

字符级把文本拆到单个字符甚至单字节；词级按空白与标点切分；子词让数据统计决定边界，高频词保留为整词词元，低频词与生僻词拆成更小的常见片段。

| 方案 | 优点 | 局限 |
|---|---|---|
| 字符级 | 实现最简单，词表规模小；按字节切分时不存在未知单元 | 每个词元信息量小，序列很长，训练与推理较慢 |
| 词级 | 切分直观，序列较短 | 词表庞大且难以收全，未知词多；词形变化各自成词，参数浪费 |
| BPE/Unigram 子词 | 主流方案，兼顾词表规模与序列长度，未登录词可由片段拼出 | 训练与检查更复杂，词表大小需要实验确定 |

字符级的主要代价在序列长度。序列变长会放大注意力计算开销与训练时间，模型在有限上下文内也更难捕捉长距离模式。词级的主要代价在覆盖率：自然语言词汇几乎无限，再大的词表也会遇到未知词，只能退化为 \`<unk>\`，信息随之丢失。

子词兼顾两方面：常见词占用一个词元，生僻词拆成片段，未知词元大幅减少。代价是词表规模的权衡，词表越大序列越短，但嵌入与输出层参数越多；词表越小参数越省，序列却越长。

实际系统的词表规模可作为参照：GPT-2 的词表为 50,257 个词元，Llama 3 使用 128K 词表；新一代模型普遍增大词表以缩短序列并改善多语言表现，代价是嵌入与输出层占用更多参数。教学实验可以从 2,000 起步，先验证完整链路，再考虑扩大规模。

## 特殊标记的协议作用

词表包含普通词元与特殊词元两类条目。特殊词元不是自然语言片段，而是训练与推理之间的协议信号，其 id 必须在训练开始前确定并写入配置，否则批次拼接与损失计算会出现错位。

| 特殊 token | 角色 |
|---|---|
| \`<pad>\` | 把批次内长度不一的序列补齐到等长 |
| \`<bos>\` | 标记序列开始，用于条件生成 |
| \`<eos>\` | 标记序列结束，训练时作为文本末尾的下一个目标 |
| \`<unk>\` | 词表外输入的兜底符号 |

缺少 \`<eos>\` 时，模型无法学习文本的结束位置；\`<pad>\` 的 id 发生变化时，损失掩码会覆盖到错误的位置。这类接口在训练开始前就应固定，而不是在训练异常出现后再回头调整。

## 仅在训练集上训练 BPE

BPE（Byte Pair Encoding）从字符或字节出发，反复合并语料中出现频率最高的相邻片段，直到词表达到目标规模。

词表只能使用训练集构建。验证集或测试集文本一旦参与词表统计，模型在评估阶段就会接触到测试文本的分布形状，构成信息泄漏。因此 \`BpeTrainer\` 只接收 \`data/processed/train.txt\`。

完整脚本写入 \`src/train_tokenizer.py\`：

\`\`\`python
# 导入必要的模块与路径配置
from tokenizers import Tokenizer, models, trainers, pre_tokenizers, decoders

INPUT = "data/processed/train.txt"
OUTPUT = "artifacts/tokenizer.json"

# BPE 模型，未登录词统一落到 <unk>
tokenizer = Tokenizer(models.BPE(unk_token="<unk>"))

# ByteLevel 预分词与解码器必须成对：一个把空格转成 Ġ 之类的可打印符号，
# 另一个负责在解码时还原，否则 decode 无法复原输入
tokenizer.pre_tokenizer = pre_tokenizers.ByteLevel()
tokenizer.decoder = decoders.ByteLevel()

trainer = trainers.BpeTrainer(vocab_size=2000, special_tokens=["<pad>", "<bos>", "<eos>", "<unk>"])

# 只喂训练集
tokenizer.train([INPUT], trainer)
tokenizer.save(OUTPUT)
print("vocab_size=", tokenizer.get_vocab_size())
\`\`\`

运行后检查文件与特殊标记的 id：

\`\`\`bash
python src/train_tokenizer.py
python -c "from tokenizers import Tokenizer; t=Tokenizer.from_file('artifacts/tokenizer.json'); print(t.get_vocab_size()); print({x:t.token_to_id(x) for x in ['<pad>','<bos>','<eos>','<unk>']})"
\`\`\`

预期的词表大小接近 2,000，但不一定恰好相等；四个特殊标记都应有非负整数 id。若文件不存在，应先确认命令在项目根目录执行，而不是在集成开发环境的其他工作目录中执行。

训练完成后必须从文件重新加载并做一次往返验证，以确认后续阶段使用同一份工件：

\`\`\`python
from tokenizers import Tokenizer

loaded = Tokenizer.from_file("artifacts/tokenizer.json")
sample = "数据库 database: v1.0"
encoding = loaded.encode(sample)

print(encoding.tokens)
print(encoding.ids)
print(loaded.decode(encoding.ids))

assert max(encoding.ids) < loaded.get_vocab_size()
\`\`\`

最后的断言用于确认所有 id 都落在词表范围内，否则后续训练在嵌入表查表时会发生索引越界。ByteLevel 是字节级预分词，任何 Unicode 字符都能表示，代价是空格的显示形式与原文不同，例如 \`Ġ\` 代表空格。验收应检查编解码一致性与词元统计，而不是要求词元字符串看起来像自然语言分词结果。

## 词表规模的评估指标

词表大小不应凭直觉确定。三个可计算的指标足以比较两个候选词表：

| 指标 | 计算方法 | 不能说明什么 |
|---|---|---|
| 验证文本词元总数 | 编码 \`valid.txt\` 后计数 | 词元少不代表质量高 |
| \`<unk>\` 比例 | unk id 数 / 全部 id 数 | 未知比例低不代表切分合理 |
| 样本往返一致性 | \`decode(encode(text))\` 人工核查 | 不能替代训练质量评估 |

在同一份 BPE 配置下，\`<unk>\` 比例异常偏高通常指向配置或语料编码问题，而不是词表规模不足。比较词表时应记录同一验证集上的词元数、典型中英文与数字标点样本的切分结果以及训练资源开销。更大的词表会缩短序列，同时扩大嵌入层与输出层参数，在小规模数据上这一取舍经常不利。

分词器、\`.pt\` 文件中的词元 id、模型权重与生成脚本四者必须相互匹配。其中任何一项发生变化，其余三项都需要重新确认。

## 要点

- 词表并非可随手替换的预处理词典，其 id 定义与嵌入权重绑定，分词器文件应随权重一同版本化。
- 字符级、词级与子词方案分别以序列长度、词表覆盖率和实现复杂度为代价，子词是当前主流折中。
- 特殊词元的 id 属于训练协议，需要在训练前固定并写入配置。
- BPE 只能在训练集上构建，并通过保存后重新加载、编解码往返与断言校验确认可用性。
`;export{e as default};
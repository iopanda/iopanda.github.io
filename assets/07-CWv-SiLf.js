var e=`---
title: 预训练数据管道：从语料到定形批次
date: 2026-09-02
category: ai-basics
summary: 数据管道把原始文本编码为定长 token 窗口，并为下一词预测任务构造偏移一位的输入与标签；Dataset 定义样本，DataLoader 负责聚批与读取顺序。
tags: [model-pretraining, data-pipeline]
keywords: [数据管道, 下一词预测, 上下文窗口, 右移标签, 数据加载器]
draft: false
---

分词器确定了文本与整数 id 的稳定映射，但模型的输入既不是字符串，也不是整数流，而是形状固定、按批组织的张量。数据管道（data pipeline）指从原始文本到定型批次（batch）的完整工序，是语料与模型之间唯一的接口。索引、形状或标注的偏差不会触发显式错误，却会让训练失去可解释性，因此管道正确性应优先于其他训练设置。

## 批处理与固定窗口的约束

单样本的梯度只反映一个窗口的样本噪声，方向波动较大；对一批样本求平均可以降低方差，使参数更新的方向更接近总体梯度。硬件层面的收益同样明显：GPU 的吞吐来自并行计算，一次处理 1,000 个 token 的耗时远小于处理 1 个 token 的 1,000 倍，足够的批规模是训练成本可控的前提。

批规模并非越大越好。显存占用随批规模线性增长，每个 epoch 的参数更新次数相应减少，模型在同一段语料上的优化步数下降。\`batch_size=16\` 与 \`context_length=128\` 是教学实验设定的预算，改动任一项都应同步记录显存占用与更新步数的变化。

文档长度不一致，而词元嵌入（token embedding）与注意力层都按固定上下文设计，因此语料必须切分为等长窗口。配置中的 \`context_length\` 就是窗口宽度，每个窗口包含 \`T\` 个输入位置。设上下文长度为 \`T\`、批大小为 \`B\`，训练目标为最小化

$$
L = -\\frac{1}{BT}\\sum_{b=1}^{B}\\sum_{t=1}^{T}\\log p_\\theta(x_{b,t+1}\\mid x_{b,\\le t})
$$

其中 $p_\\theta$ 表示模型在位置 $t$ 对下一个 token 的预测分布。该式中的下标错位正是下一节要构造的标签关系。

## 输入与标签的右移构造

设一段 token 序列为 \`[14, 38, 9, 21, 7]\`，上下文长度 \`T=4\`。任务是依据前文预测下一个 token，同一段序列因此被切成两个错开一位的张量：

| 名称 | 内容 | 模型任务 |
|---|---|---|
| \`x\`（输入） | \`[14, 38, 9, 21]\` | 已经看见的 token |
| \`y\`（标签） | \`[38, 9, 21, 7]\` | 每个位置的下一个 token |

位置 \`i\` 的标签是模型读取 \`x[0..i]\` 后应预测的 token，即 \`x[i+1]\`。切片写法一次完成该关系：\`x, y = chunk[:-1], chunk[1:]\`。若标签与输入完全相同，模型只需学习恒等映射便可将损失压到接近零；这种解不包含任何外推能力，遇到未见过的前文即失效。标签比输入晚一步，学到的才是条件预测。

模型在每个位置输出词表上的未归一化分数，交叉熵先做 \`log_softmax\` 再逐位置比较，因此 \`x\` 与 \`y\` 的形状必须完全一致。语料由多篇独立文档组成时，应在文档之间插入 \`<eos>\`，使模型能够区分文档边界；训练、验证与测试必须各自编码，并始终使用同一份分词器。

## token 序列的保存与检查

简单方案是把每个子集分别编码为一维 \`.pt\` 文件：

\`\`\`text
data/
  processed/train.txt
  tokenized/train.pt
  tokenized/valid.pt
artifacts/tokenizer.json
src/data.py
\`\`\`

编码的核心是保存整数张量，而非 Python 字符串或列表。\`torch.load\` 之后直接得到可切片的 \`torch.Tensor\`，Dataset 只做张量切片，省去运行时转换。

\`\`\`python
from pathlib import Path
import torch
from tokenizers import Tokenizer

tokenizer = Tokenizer.from_file("artifacts/tokenizer.json")
eos_id = tokenizer.token_to_id("<eos>")

def encode_file(source: str, target: str) -> None:
    text = Path(source).read_text(encoding="utf-8")
    ids = tokenizer.encode(text).ids + [eos_id]
    torch.save(torch.tensor(ids, dtype=torch.long), target)

encode_file("data/processed/train.txt", "data/tokenized/train.pt")
\`\`\`

\`torch.long\` 是必要条件：嵌入层与 \`cross_entropy\` 都要求类别索引为整型，浮点 id 会在第一次前向时抛出 dtype 错误。编码完成后应打印 token 总数与前 20 个 id，并将若干 id 解码回文本，确认“文本—id—文本”的往返没有偏移。

## Dataset 与 DataLoader 的职责边界

两层职责需要分开，否则修改任一训练参数都会牵连样本定义：

| 组件 | 职责 | 不负责 |
|---|---|---|
| \`Dataset\` | \`__len__\` 报告样本总数；\`__getitem__\` 按索引切出 \`(x, y)\` | 打乱、聚批、并行加载 |
| \`DataLoader\` | 按 \`batch_size\` 聚批、按 \`shuffle\` 决定顺序、多进程预取 | 样本内部结构、窗口如何切分 |

\`__len__\` 返回 \`len(ids) - context_length\`，即 token 流中可能的窗口起点数，窗口重叠是正常且必要的。\`__getitem__\` 从索引处切出 \`context_length + 1\` 个 token，再用两个切片完成右移。

\`\`\`python
from pathlib import Path
import torch
from tokenizers import Tokenizer
from torch.utils.data import Dataset, DataLoader

class NextTokenDataset(Dataset):
    def __init__(self, token_ids: torch.Tensor, context_length: int):
        if token_ids.dtype != torch.long:
            raise TypeError("token ids 必须是 torch.long")
        if len(token_ids) <= context_length:
            raise ValueError("token 数必须大于 context_length")
        self.ids = token_ids
        self.context_length = context_length

    def __len__(self):
        return len(self.ids) - self.context_length

    def __getitem__(self, index):
        chunk = self.ids[index:index + self.context_length + 1]
        return chunk[:-1], chunk[1:]

def encode_split(split: str, tokenizer_path="artifacts/tokenizer.json"):
    tokenizer = Tokenizer.from_file(tokenizer_path)
    text = Path(f"data/processed/{split}.txt").read_text(encoding="utf-8")
    eos_id = tokenizer.token_to_id("<eos>")
    ids = tokenizer.encode(text).ids + [eos_id]
    output = Path(f"data/tokenized/{split}.pt")
    output.parent.mkdir(parents=True, exist_ok=True)
    torch.save(torch.tensor(ids, dtype=torch.long), output)
    print(split, "tokens=", len(ids), "saved=", output)

if __name__ == "__main__":
    encode_split("train")
    encode_split("valid")
    train_ids = torch.load("data/tokenized/train.pt", weights_only=True)
    loader = DataLoader(NextTokenDataset(train_ids, 128), batch_size=16, shuffle=True, drop_last=True)
    x, y = next(iter(loader))
    print("x", x.shape, x.dtype, "y", y.shape, y.dtype)
\`\`\`

在项目根目录执行 \`python src/data.py\`，预期依次输出 train 与 valid 的 token 数以及 \`torch.Size([16, 128])\`。

\`shuffle=True\` 打乱的是窗口的送出顺序，不会重新划分 train、valid、test。数据划分属于编码前的步骤，两者混用会造成验证集泄漏。相邻窗口仍可能来自同一文档，这是随机窗口采样的已知性质，教学规模下可以接受。\`drop_last=True\` 保证每个批次形状严格为 \`[16, 128]\`，代价是丢弃末尾不足一批的样本；验证集加载器通常设 \`shuffle=False\`，使每次评估使用相同窗口，验证损失才可比较。等长窗口不需要填充（padding）与注意力掩码，遇到长度不一的样本时才需要补齐，并在损失函数中屏蔽填充位置。

## 训练前的数据检查

直接启动训练会把数据错误与模型错误混在一起。训练前应完成以下检查：

- \`x.min() >= 0\` 且 \`x.max() < vocab_size\`，否则嵌入查表越界；
- \`x.shape == y.shape == (batch_size, context_length)\`，否则输出与标签无法对齐；
- 解码若干窗口，确认没有乱码、整段重复或混入验证集文本。

| 现象 | 先检查 | 通常原因 |
|---|---|---|
| \`token 数必须大于 context_length\` | 打印 token 总数 | 语料过小或窗口过长；降低 \`context_length\` 并记录 |
| \`x.max()\` 大于等于词表大小 | 检查编码与词表 | 使用了旧分词器，或 id 未重新映射 |
| 解码出现乱码 | 抽查原始文本 | 编码与解码路径不一致，或文件不是 UTF-8 |
| 最后一个批次形状不符 | 检查加载器参数 | 未设置 \`drop_last=True\` |

当总 token 数较少时，\`context_length=128\` 可能使可用窗口不足。这是数据量不足的信号，不应通过复制同一行文本补充数据；更合理的做法是降低上下文长度完成实验，并在记录中注明限制。

因果语言模型的“不访问未来”并非在 Dataset 中删除未来 token：\`y\` 本来就包含答案，阻止模型利用未来信息的是模型内部的因果掩码。数据管道负责提供正确的样本，防泄漏由模型结构承担。
`;export{e as default};
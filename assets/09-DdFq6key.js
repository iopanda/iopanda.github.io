var e=`---
title: 参数更新顺序与训练检查点
date: 2026-09-02
category: ai-basics
summary: 单次参数更新遵循前向、损失、反向、裁剪、更新的数据依赖顺序；完整检查点除模型权重外还需优化器状态、步数、配置与随机数状态才能精确恢复训练。
tags: [model-pretraining, training-loop]
keywords: [训练循环, 交叉熵损失, 梯度裁剪, 检查点, 优化器状态]
draft: false
---

模型已经能在每个位置输出词表分数，将其变为可训练的系统只差一个循环。循环内几行代码的顺序具有数据依赖，颠倒顺序通常不会报错，却会改变优化的语义，使损失曲线无法解释。

一次参数更新是训练的原子动作：取一批数据，前向计算各位置的预测，与真实的下一个 token 比较得到损失，反向传播求出梯度，再更新参数。预训练把这一动作重复数千到数十亿次。每一步都消费上一步的产物，因此执行顺序不是代码风格问题。

## 单次参数更新的数据依赖

前向必须早于反向，\`zero_grad\` 必须早于 \`backward\`。反向传播计算的是“当前参数下”损失对参数的梯度；先更新参数再反向，得到的是旧参数对应的梯度。PyTorch 默认累加梯度，缺少 \`zero_grad\` 会让上一步的梯度混入本步，更新方向被污染。

梯度裁剪必须位于 \`step\` 之前。裁剪限制的是即将施加到参数上的梯度范数，先更新再裁剪，越界的梯度已经写入参数。设梯度为 $g$，截断阈值为 $c$，裁剪后的梯度为

$$
\\tilde{g} = g \\cdot \\min\\left(1, \\frac{c}{\\|g\\|_2}\\right)
$$

优化器位于流程末端，只按照算出的梯度移动参数，不判断目标本身是否正确。

\`\`\`mermaid
flowchart LR
    A[batch x,y] --> B[MiniGPT x]
    B --> C[logits B×T×V]
    C --> D[cross entropy]
    D --> E[backward]
    E --> F[clip grad]
    F --> G[optimizer.step]
\`\`\`

语言模型的交叉熵沿词表维比较预测与正确 id。\`F.cross_entropy\` 的类别维位于最后一维，对 \`[B, T, V]\` 的 logits 最稳妥的写法是先展平：

\`\`\`python
import torch.nn.functional as F

logits = model(x)                       # [B, T, V]
loss = F.cross_entropy(logits.flatten(0, 1), y.flatten())
\`\`\`

随机初始化模型的损失通常接近 \`ln(vocab_size)\`，即均匀猜测的熵。该数值只能说明前向形状正确，不能作为训练成功的证据；有效的判断依据是验证损失随时间下降以及生成质量改善。

## 训练循环的验证与观测

训练循环反复执行取数据、更新参数、记录状态。单步改进通常很小，学习效果来自循环的累积。循环还承担两项容易被省略的工作：周期验证与过程可见性。

周期验证在未参与参数更新的数据上计算损失，用于判断模型的泛化行为，而不是训练集拟合程度。过程可见性要求定期输出损失与梯度范数，使训练过程可观测、可中断、可比较。缺少这两项时，问题往往在训练结束后才暴露。

\`model.train()\` 与 \`model.eval()\` 切换 dropout、BatchNorm 等模块的行为。当前 MiniGPT 没有 dropout，验证阶段仍应调用 \`eval()\` 与 \`torch.no_grad()\`：前者关闭训练期随机行为，后者不构建计算图并降低显存占用，保证验证损失不含训练期特有的随机性。

\`\`\`python
import random
import numpy as np
import torch
from torch import nn

def set_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)

def evaluate(model: nn.Module, loader, device: str, max_batches=20) -> float:
    model.eval()
    losses = []
    with torch.no_grad():
        for batch_index, (x, y) in enumerate(loader):
            if batch_index >= max_batches:
                break
            logits = model(x.to(device))
            losses.append(F.cross_entropy(logits.flatten(0, 1), y.to(device).flatten()).item())
    model.train()
    return sum(losses) / len(losses)

set_seed(42)
model = model.to(device)
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)
for step, (x, y) in enumerate(train_loader, start=1):
    x, y = x.to(device), y.to(device)
    optimizer.zero_grad(set_to_none=True)
    logits = model(x)
    loss = F.cross_entropy(logits.flatten(0, 1), y.flatten())
    loss.backward()
    grad_norm = torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
    optimizer.step()
    if step % 100 == 0:
        print({"step": step, "train_loss": loss.item(), "grad_norm": float(grad_norm)})
\`\`\`

设备、超参数与随机种子应写入代码或配置。依赖运行环境的隐式状态会导致同一份代码在不同机器上产生不同曲线。上述代码不启用混合精度，以保证 CPU 与 GPU 上的数值行为都可读。

## 检查点的内容与恢复语义

检查点是训练过程中定期保存的状态快照。预训练持续时间常达数天至数月，断电、超时或显存不足都可能导致进程退出，从零重启的成本不可接受。检查点同时支持实验对比与故障回滚。

仅保存 \`model.state_dict()\` 得到的是推理权重：可以加载并生成文本，但无法精确恢复训练轨迹。

| 保存内容 | 作用 | 仅保存权重的后果 |
|---|---|---|
| 模型权重 | 当前学到的参数 | 可用于推理，不足以续训 |
| 优化器状态 | AdamW 的一阶、二阶矩，即历史梯度的统计记忆 | 优化器状态重置，损失曲线出现断层 |
| step 计数 | 对齐日志与学习率计划 | 无法确定继续的起点 |
| config 与分词器路径 | 重建模型结构与数据流 | 换环境后无法重建同一模型 |
| 随机数状态 | 复现后续数据顺序 | 后续曲线无法严格匹配 |

\`\`\`python
from pathlib import Path
import torch

def save_checkpoint(path, model, optimizer, step, config):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    torch.save({
        "model_state": model.state_dict(),
        "optimizer_state": optimizer.state_dict(),
        "step": step,
        "config": config,
    }, path)

def load_checkpoint(path, model, optimizer, device):
    checkpoint = torch.load(path, map_location=device, weights_only=True)
    model.load_state_dict(checkpoint["model_state"])
    optimizer.load_state_dict(checkpoint["optimizer_state"])
    return checkpoint["step"], checkpoint["config"]
\`\`\`

保存节奏通常按固定步数写入历史检查点，如 \`checkpoints/step-000500.pt\`，并单独维护 \`best-valid.pt\`，仅在验证损失创新低时覆盖。测试损失不应参与最佳检查点的选择：测试集一旦用于模型选择便不再具备独立评估意义，只能留作最终报告。

\`torch.load\` 反序列化不受信任的 \`.pt\` 文件存在代码执行风险，加载时应使用 \`weights_only=True\`。

## 最小训练程序的组装

以下程序依赖前面的 \`src/data.py\` 与 \`src/model.py\`，必须在项目根目录运行。

\`\`\`python
import csv, random
from pathlib import Path
import numpy as np
import torch
import torch.nn.functional as F
import yaml
from tokenizers import Tokenizer
from torch.utils.data import DataLoader
from src.data import NextTokenDataset
from src.model import MiniGPT

cfg = yaml.safe_load(Path("configs/minigpt.yaml").read_text())
random.seed(cfg["seed"]); np.random.seed(cfg["seed"]); torch.manual_seed(cfg["seed"])
device = "cuda" if torch.cuda.is_available() else "cpu"
m, t = cfg["model"], cfg["training"]
tokenizer = Tokenizer.from_file(cfg["tokenizer_path"])
train_ids = torch.load("data/tokenized/train.pt", weights_only=True)
valid_ids = torch.load("data/tokenized/valid.pt", weights_only=True)
train_loader = DataLoader(NextTokenDataset(train_ids, m["context_length"]), batch_size=t["batch_size"], shuffle=True, drop_last=True)
valid_loader = DataLoader(NextTokenDataset(valid_ids, m["context_length"]), batch_size=t["batch_size"], shuffle=False, drop_last=True)
model = MiniGPT(tokenizer.get_vocab_size(), **m).to(device)
optimizer = torch.optim.AdamW(model.parameters(), lr=t["learning_rate"])
run_dir = Path("runs") / cfg["run_name"]
(run_dir / "checkpoints").mkdir(parents=True, exist_ok=True)
(run_dir / "config.yaml").write_text(yaml.safe_dump(cfg), encoding="utf-8")

def loss_on(loader, limit=20):
    model.eval(); values = []
    with torch.no_grad():
        for i, (x, y) in enumerate(loader):
            if i == limit: break
            logits = model(x.to(device))
            values.append(F.cross_entropy(logits.flatten(0, 1), y.to(device).flatten()).item())
    model.train()
    return sum(values) / len(values)

best = float("inf")
with (run_dir / "metrics.csv").open("w", newline="") as file:
    writer = csv.DictWriter(file, fieldnames=["step", "train_loss", "valid_loss", "grad_norm"])
    writer.writeheader()
    iterator = iter(train_loader)
    for step in range(1, t["max_steps"] + 1):
        try: x, y = next(iterator)
        except StopIteration: iterator = iter(train_loader); x, y = next(iterator)
        x, y = x.to(device), y.to(device)
        optimizer.zero_grad(set_to_none=True)
        loss = F.cross_entropy(model(x).flatten(0, 1), y.flatten())
        loss.backward()
        grad_norm = float(torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0))
        optimizer.step()
        valid_loss = ""
        if step % t["eval_every"] == 0:
            valid_loss = loss_on(valid_loader)
            print(f"step={step} train={loss.item():.4f} valid={valid_loss:.4f}")
            if valid_loss < best:
                best = valid_loss
                torch.save({"model_state": model.state_dict(), "config": cfg, "step": step}, run_dir / "checkpoints/best-valid.pt")
        writer.writerow({"step": step, "train_loss": loss.item(), "valid_loss": valid_loss, "grad_norm": grad_norm})
        file.flush()
torch.save({"model_state": model.state_dict(), "config": cfg, "step": t["max_steps"]}, run_dir / "checkpoints/latest.pt")
\`\`\`

第一次运行应把 \`max_steps\` 设为 20，确认生成 \`metrics.csv\` 与检查点后再恢复为 1,000。若提示 \`No module named src\`，说明命令不在项目根目录执行；若验证加载器为空，先降低 \`batch_size\`。

恢复训练需要在创建优化器之后、进入循环之前加载检查点：

\`\`\`python
resume = Path("runs") / cfg["run_name"] / "checkpoints/latest.pt"
start_step = 0
if resume.exists():
    saved = torch.load(resume, map_location=device, weights_only=True)
    model.load_state_dict(saved["model_state"])
    start_step = saved["step"]
    print("resuming from", start_step)
\`\`\`

并把 \`range(1, t["max_steps"] + 1)\` 改为 \`range(start_step + 1, t["max_steps"] + 1)\`。本程序中的 \`latest.pt\` 不含优化器状态，属于权重恢复而非严格等价续训；精确续训应使用上文 \`save_checkpoint\`/\`load_checkpoint\` 并保存 \`optimizer_state\`。验证方式为：先跑 20 步，将 \`max_steps\` 改为 30 后再次运行，终端应输出 \`resuming from 20\`。

## 训练曲线的诊断

| 现象 | 常见含义 | 先检查 |
|---|---|---|
| train 与 valid 同时下降 | 参数在有效更新 | 继续至既定预算 |
| train 下降、valid 上升 | 过拟合或验证集泄漏 | 停止选择，检查数据划分 |
| 损失为 NaN | 数值不稳定 | 学习率、数据 id 范围、梯度范数 |
| 两者几乎不变 | 模型未有效学习 | 标签是否右移、参数是否更新、学习率 |
| valid 明显低于 train | 训练含 dropout 或分布差异 | 确认 eval 模式，审计数据 |

损失下降只说明训练目标在下降，不能证明模型具备泛化能力，也不能排除记忆训练数据的可能。后续评估应使用固定提示词与保留样本进行定性检查，并以独立测试集报告结果。

可交付的最小实验应包含配置、固定随机种子、日志、训练与验证损失、最新检查点与最佳验证检查点。这些材料共同回答设置内容、参数是否更新、泛化是否改善以及能否从中断处继续四个问题。
`;export{e as default};
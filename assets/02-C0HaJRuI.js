var e=`---
title: 可复现性的构成与实验追踪
date: 2026-09-02
category: ai-basics
summary: 分析固定随机种子的作用边界，并说明配置文件、输入清单、环境快照、指标记录与一页报告如何构成可审计的实验记录。
tags: [model-pretraining, reproducibility]
keywords: [可复现性, 随机种子, 实验追踪, 数据清单, 检查点]
draft: false
---

可复现性（reproducibility）指给定同一份输入（数据、代码、配置与环境），其他实验者能依据记录重跑并获得足够接近的结果；若存在差异，也能沿记录定位原因。仅有“运行过”的记录没有留下可核验的证据。

预训练通常经历上千步迭代，数据、代码、环境或硬件变化都可能改变检查点（checkpoint）与生成表现。缺少记录时，“本次是否优于上次”和“改进来自何处”都无法回答。可复现性把训练实验转化为审计对象，使数值差异可逐项追溯。

## 随机种子的作用边界

\`seed: 42\` 固定随机数发生器的初始状态，其作用范围主要包括参数初始化、数据打乱顺序与 dropout 掩码。一次实验的结果还依赖更多因素：

| seed 未覆盖的因素 | 例子 | 后果 |
|---|---|---|
| 数据版本 | 清洗脚本修改、文件被替换 | 输入变化，损失曲线仍可绘制 |
| 代码 | 未保存提交、采样逻辑被修改 | 生成结果不同且无法归因 |
| 依赖环境 | PyTorch 升级、CUDA 版本变化 | 同一代码出现数值差异 |
| 硬件 | CPU 与 GPU、不同 GPU 型号 | 浮点累加顺序不同，结果不完全一致 |

运行产物可视为多个输入的函数：

$$
C=F(D,K,G,E,H)
$$

其中 $D$ 为数据，$K$ 为代码，$G$ 为配置，$E$ 为软件环境，$H$ 为硬件；seed 是 $G$ 的一个字段。PyTorch 文档明确说明，不同版本、不同平台以及 CPU 与 GPU 之间不承诺逐位一致；即使种子相同，部分 CUDA 算子仍可能因非确定性实现产生差异。目标因而是让设置与产物可追溯，并在固定环境中获得可接受的一致性。

## 配置作为单一入口

超参数散落在代码中时，每次运行都“差不多”，却无法说明差异来源。把会改变结论的参数集中到一个 YAML 文件，两次实验的差异就成为文件之间的 diff。数据路径、评测频率与检查点频率同样影响结论。

\`\`\`yaml
run_name: minigpt-v1
seed: 42
data:
  train_path: data/tokenized/train.pt
  valid_path: data/tokenized/valid.pt
  tokenizer_path: artifacts/tokenizer.json
model:
  vocab_size: 2000
  context_length: 128
  d_model: 128
  n_heads: 4
  n_layers: 4
training:
  batch_size: 16
  learning_rate: 0.0003
  max_steps: 1000
  eval_every: 100
  checkpoint_every: 500
\`\`\`

启动命令也要记录：

\`\`\`bash
python -m src.train --config configs/minigpt-v1.yaml --run-dir runs/minigpt-v1
\`\`\`

每次运行使用独立目录：

\`\`\`text
runs/minigpt-v1/
  config.yaml
  environment.txt
  data-manifest.json
  metrics.csv
  checkpoints/best-valid.pt
  generation.md
\`\`\`

数据清单至少记录路径、字节数与 SHA-256。哈希只证明内容未变，不能证明合法授权；它补充来源记录，不能替代许可核验。

## 输入与环境的固定

在项目根目录执行哈希命令，将真实输入指纹写入 run 目录。macOS 与 Linux 使用 \`shasum\`，Windows PowerShell 使用 \`Get-FileHash\`。路径必须与配置中的 \`run_name\` 一致，同一实验的配置、哈希、指标与检查点应位于同一目录：

\`\`\`bash
shasum -a 256 data/processed/train.txt data/processed/valid.txt artifacts/tokenizer.json > runs/minigpt-v1/input-sha256.txt
\`\`\`

\`\`\`powershell
Get-FileHash data/processed/train.txt, data/processed/valid.txt, artifacts/tokenizer.json -Algorithm SHA256 | Out-File runs/minigpt-v1/input-sha256.txt
\`\`\`

环境快照记录 Python 版本、已安装包以及 PyTorch 与 CUDA 状态：

\`\`\`bash
python --version > runs/minigpt-v1/environment.txt
pip freeze >> runs/minigpt-v1/environment.txt
python -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.version.cuda)" >> runs/minigpt-v1/environment.txt
\`\`\`

写入后确认两个文件非空。评审者据此核对输入与依赖，再讨论损失差异；缺少这一步只能依赖猜测。

## 指标记录与受控比较

逐 step 记录损失、学习率与梯度范数，把训练质量从印象转化为可分析数据；缺少逐 step 记录就无法绘制曲线、定位异常位置或进行受控比较。

初期使用 CSV 或 JSONL 即可，不必先接入实验平台。每条记录包含 \`run_name\` 与 \`step\`：

\`\`\`text
run_name,step,split,loss,learning_rate,grad_norm
minigpt-v1,100,train,5.72,0.0003,0.84
minigpt-v1,100,valid,5.81,0.0003,
\`\`\`

比较实验时一次只改变一个变量。将 \`context_length\` 从 64 改为 128 时，其余配置、数据切分、训练步数与评测提示应保持不变；同时修改模型规模、数据与学习率，结果无论好坏都无法归因。

Weights & Biases、MLflow 等工具提供可视化与集中存储，但不是可复现性的前提；采用前需确认项目可见性、团队权限及受限数据、提示词或模型输出是否会被上传。

指标文件也必须随 run 目录保存；曲线截图会丢失精确数值与上下文，定位某一尖锐波动对应的 step 仍需回到原始 CSV。

## 一页报告与审计链

训练结束不等于实验结束。报告将分散记录压缩为一页可审查的结论，回答“训练了一个模型”包含哪些证据。限制为一页是有意设计：只保留支撑结论的材料，避免平台截图堆成资料目录。

| 部分 | 内容 |
|---|---|
| 问题与边界 | 教学规模 Mini GPT，不表述为通用大模型 |
| 数据声明 | 来源、许可证、清洗规则、切分方式 |
| 配置 | 参数量、tokenizer、训练预算、硬件 |
| 选择规则 | 按最低验证损失选择检查点，测试集不参与选择 |
| 证据 | 训练与验证曲线、固定提示词的全部输出、已知失败案例 |
| 限制与复现 | 小数据记忆、偏见、无安全对齐；准确命令与版本信息 |

生产级预训练还需要数据治理、分布式容错、隐私与安全评估，属于另一层级。本单元建立的是可迁移的最小纪律：数值差异能沿记录逐项排查，评审者无需追问即可判断实验是否可信。无法说明成功依据的记录等同于没有记录。
`;export{e as default};
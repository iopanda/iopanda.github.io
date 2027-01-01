var e=`---
title: 偏好优化：相对取舍的表达与 DPO 的约束机制
date: 2026-09-02
category: ai-basics
summary: 偏好优化表达监督微调无法表达的相对取舍；本文说明偏好对的构造、同题约束、beta 的 KL 含义，以及直接偏好优化的参考锚点与安全边界。
tags: [model-alignment, preference-optimization]
keywords: [直接偏好优化, 偏好数据, KL 约束, 参考策略, 人类反馈对齐]
draft: false
---

监督微调（SFT）定义「答案应当是什么样」，但许多场景需要表达更细的取舍：两个回答都正确，其中一个简洁、有依据并在应当拒绝时拒绝，另一个绕了较长的篇幅且混入无依据的内容。目标答案只能描述前一种回答的形态，无法说明「在都能回答时，前者更可取」。偏好优化（preference optimization）正是为表达这种相对偏好而设计的训练方法，其核心是用同一问题的优选与拒选回答构成对照样本。

## 监督微调的表达边界

SFT 的训练样本由一个问题和一个目标答案组成，学习信号是提高该答案的续写概率。它能教会模型答案的样式，不能表达两个可行回答之间的可靠性差异。偏好优化把同一提示下的优选回答（chosen）与拒选回答（rejected）同时送入训练，使模型相对提高对前者的偏好。两者分工可以概括为：SFT 负责模仿，偏好优化负责比较。

| 对比项 | SFT | 偏好优化（DPO） |
|---|---|---|
| 数据形态 | 一个问题对应一个目标答案 | 同一提示对应 chosen 与 rejected 一对 |
| 学习信号 | 提高目标答案的续写概率 | 拉大 chosen 相对 rejected 的偏好差距 |
| 能表达 | 答案应当是什么样 | 两个回答都成立时，哪一个更可靠、更符合边界 |
| 局限 | 无法表达相对取舍，目标答案未必最优 | 只反映偏好数据中的取舍，不新增知识，仍会产生幻觉 |

## 偏好对的构造与同题约束

每条偏好样本包含三个字段：chosen 是同一问题下人工判定更符合要求的回答；rejected 是被放弃的回答，它不一定错误，常常只是次优；此外还需要说明 chosen 更优的人工理由，这既是结果可解释的前提，也是事后审核的依据。

同一问题的约束是偏好学习的实验纪律。偏好训练本质上是一次对照实验，唯一允许变化的变量是回答本身。若 chosen 与 rejected 使用不同的提示，模型无法判断输出差异来自回答质量，还是来自题目难度、话题或措辞；它可能学成「某种问法对应某种答法」，而非「这个回答更好」。同理，两个回答只应在质量上拉开差距，不能把更长的篇幅等同于更好的质量，篇幅更长但包含编造内容的回答反而更差。

$\\beta$ 是 DPO 的超参数，控制对参考策略的 KL 约束强度。$\\beta$ 越大，模型越接近参考策略，更新越保守；$\\beta$ 越小，约束越弱，偏好方向的变化越明显，偏离参考策略的风险也越高。

## 直接偏好优化的隐式奖励与约束

经典的人类反馈强化学习（RLHF）需要两个阶段：先训练奖励模型，再用近端策略优化（PPO）让策略最大化奖励，流程繁重且难以调参。直接偏好优化（Direct Preference Optimization，DPO）的出发点是偏好数据本身足以定义隐式奖励，于是把对齐目标写成二分类式损失，省去奖励模型与 PPO 两套组件：

$$
\\mathcal{L}_{\\mathrm{DPO}}(\\pi_\\theta;\\pi_{\\mathrm{ref}})
= -\\mathbb{E}_{(x,y_w,y_l)}\\left[\\log \\sigma\\left(\\beta \\log \\frac{\\pi_\\theta(y_w\\mid x)}{\\pi_{\\mathrm{ref}}(y_w\\mid x)} - \\beta \\log \\frac{\\pi_\\theta(y_l\\mid x)}{\\pi_{\\mathrm{ref}}(y_l\\mid x)}\\right)\\right]
$$

DPO 并非无约束地朝偏好方向推动，损失函数内建两项约束。其一是参考锚点：训练前的模型作为参考策略（reference policy），损失用序列对数概率之比 $\\log(\\pi_\\theta(y\\mid x)/\\pi_{\\mathrm{ref}}(y\\mid x))$ 衡量策略相对参考策略的偏离，使模型在迎合偏好数据的同时不会抹去过多的预训练能力。其二是 KL 强度 $\\beta$，它控制偏好收益与偏离参考代价之间的权衡，也是上述约束的松紧参数。

本章继续采用 LoRA，只更新适配器并冻结基座。这在工程上又增加一层限制，使参数偏离自然更小；小样本偏好训练尤其需要这种保守性。

## 偏好优化的能力边界

偏好优化只反映偏好数据与训练设置中的取舍，不能替代安全机制，这一点需要明确说明。数据中若包含偏见或仇恨内容，模型可能学会放大，而非学会拒绝，因为 rejected 的选择本身就是价值观输入。偏好训练不改变模型的底层知识，也不保证事实正确，幻觉不会因此消失。政策、权限控制、人类审核与安全评测属于另一套机制，均不能省略。

数据量较小时还容易过拟合写法：模型学会更礼貌、更长的措辞，但可观察行为没有变得更可靠。动手活动因此必须用未参与训练的问题验证。

## 最小 DPO 实验与行为验证

创建 \`finetune/data/preferences.jsonl\`，每行对应同一问题的一个优选与一个拒选回答：

\`\`\`json
{"prompt":[{"role":"system","content":"你是课程助教。没有依据时说不知道。"},{"role":"user","content":"主键允许重复吗？"}],"chosen":[{"role":"assistant","content":"不允许。主键用于唯一标识每一行，因此值必须唯一且不能为 NULL。"}],"rejected":[{"role":"assistant","content":"主键一般允许重复，只要查询速度快即可。"}]}
\`\`\`

数据至少包含 15 对，覆盖三类：有依据的正确回答、拒绝编造、遵守简洁格式。每对由人工写出理由，并确认 rejected 不含仇恨、隐私、恶意指令等不应反复训练的内容。检查规则如下表所示。

| 检查项 | 要求 |
|---|---|
| 提示一致 | chosen 与 rejected 共享同一问题，不允许更换题目 |
| rejected 可接受 | 仅为次优回答，不含仇恨、隐私、恶意指令 |
| 理由可解释 | 能说明 chosen 更好的原因，而非「更长、更礼貌」 |
| 覆盖三类 | 有依据正确、拒绝编造、简洁格式均有样本 |

先在 \`check_data.py\` 中增加检查：每行三个字段齐全，且 chosen 与 rejected 的提示部分逐字一致。再创建 \`finetune/src/train_dpo.py\`：

\`\`\`python
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, TrainingArguments
from trl import DPOTrainer

model_id = "Qwen/Qwen2.5-0.5B-Instruct"
data = load_dataset("json", data_files="finetune/data/preferences.jsonl", split="train")
tokenizer = AutoTokenizer.from_pretrained(model_id); tokenizer.pad_token = tokenizer.eos_token
model = AutoModelForCausalLM.from_pretrained(model_id)
args = TrainingArguments(output_dir="finetune/runs/dpo-v1", per_device_train_batch_size=1,
    gradient_accumulation_steps=8, learning_rate=5e-6, num_train_epochs=1,
    logging_steps=1, report_to="none", seed=42)
peft = LoraConfig(r=8, lora_alpha=16, target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
trainer = DPOTrainer(model=model, args=args, train_dataset=data, processing_class=tokenizer,
    peft_config=peft, beta=0.1)
trainer.train(); trainer.save_model("finetune/runs/dpo-v1/adapter")
\`\`\`

先运行 3 个训练步，观察日志中是否出现 \`rewards/chosen\`、\`rewards/rejected\` 或当前版本的等价指标。TRL 的指标命名随版本变化，报错字段不存在时，应按官方文档对应版本的接口调整，不要把旧教程的写法混入代码。若日志缺少这类指标，应查阅当前版本文档寻找等价字段；若训练很快结束且指标没有变化，则检查 \`preferences.jsonl\` 是否正确加载、样本行数是否充足。

训练完成后，至少选择 5 个未参与偏好训练的问题，以相同的随机种子与参数对比 SFT 与 DPO 适配器，记录全部输出与失败案例。回答更礼貌不构成成功判据；需要指出一个真实改变的可观察行为，例如应当在无依据时拒绝回答，或不再用冗长篇幅绕过一个简单问题。若仅措辞更客气、篇幅更长，则很可能过拟合了偏好数据的写法。

## 要点

- SFT 表达答案形态，偏好优化表达多个可行回答之间的相对取舍。
- 偏好对必须共享同一提示，只让回答质量成为变量。
- DPO 用参考策略与 $\\beta$ 控制偏离；$\\beta$ 越大，KL 约束越强，更新越保守。
- DPO 省去奖励模型与 PPO，但不改变底层知识，也不保证事实正确。
- 偏好训练不能替代政策、权限、人工审核与安全评测。
`;export{e as default};
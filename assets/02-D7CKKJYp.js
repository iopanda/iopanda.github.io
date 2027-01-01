var e=`---
title: Dataset、Template、Recipe 与 Export：微调链路的四层协议
date: 2026-09-04
category: ai-basics
summary: 分析 LLaMA-Factory 中数据声明、对话模板、训练配方与导出目标如何决定微调能否上线，以及错配为何不报错。
tags: [framework, training, fine-tuning, llama-factory, dataset, template, export]
keywords: [LLaMA-Factory, 数据声明, 对话模板, 训练配方, 模型导出]
draft: false
---

模型完成训练、损失曲线收敛，首次上线对话却答非所问。排查后发现训练使用模型自带的 chat template，推理端按默认规则拼接消息；程序没有异常，出错的是训练与推理之间的协议。

这类故障在微调项目中比学习率设置错误更常见，也更隐蔽。学习率错误会在损失曲线上迅速暴露，协议错配则可能一直正常执行，直到用户提出第一个问题。LLaMA-Factory 将训练链路中最易分叉的层次收进统一入口，包括数据格式、对话模板（chat template）、训练配方（recipe）与导出目标。

## 数据声明与格式解析

数据文档规定了两种主要格式：alpaca 与 sharegpt；文件类型支持 json、jsonl、csv、parquet 与 arrow；\`dataset_info.json\` 描述 file_name、formatting、ranking、columns 与 tags 等字段。这种声明方式要求使用者回答：数据采用何种格式、哪一列对应哪个角色、是否为偏好数据、是否包含多模态信息、应如何转换为统一的训练语义。

格式声明的错误通常不会改变程序的控制流，却会改变数据的解释方式。同一份 JSON 采用 instruction / input / output 字段与采用 conversations 嵌套结构，在 alpaca 与 sharegpt 下对应不同的解析路径。前者通常表示单轮问答，后者把角色信息编码在嵌套结构中。将 sharegpt 数据声明为 alpaca 时，若字段不匹配，加载阶段会抛出错误；若字段恰好兼容或数据已经过预处理，流程可能正常完成，但 system 消息会被当作普通用户输入，多轮历史被压缩为单轮。损失仍然下降，训练目标已经偏离。

数据接入由框架内部的数据引擎完成，\`datasets.load_dataset\` 不直接暴露给使用者：通过 \`DataArguments\` 指定数据源，读取 dataset_info，调用 \`load_dataset\`，由 converter 完成格式统一，并同时支持 streaming 与非 streaming 模式。统一引擎的价值在于多源接入、格式转换与采样策略处于同一套规则之下。

## 对话模板的协议作用

README 中的一句说明值得单独记录：**Remember to use the SAME template in training and inference.** 该要求构成训练与推理之间协议一致性的约束，超出操作提示的范围。

对于 chat 与 instruct 模型，模板决定消息如何序列化，决定 system、user、assistant 与 tool call 等角色如何编码，从而决定训练分布与推理分布是否一致。模板错配的典型结果包括回答偏离问题、工具调用格式错误、推理表现与训练阶段不一致。

因此模板在 LLaMA-Factory 中属于数据与模型之间的协议层，其位置高于数据清洗与导出配置。模板缺少单一事实来源时问题更难定位：训练脚本保存一份，推理服务的启动参数保存一份，Web UI 的下拉框保存第三份。任意两份不同，模型就会接收到训练中未出现的输入分布；这三处通常由不同人员在不同时间配置。

## examples 目录与训练配方

examples 目录包含大量可直接使用的 recipe：LoRA SFT、LoRA DPO、reward modeling、KTO、QLoRA、全参数微调、DeepSpeed ZeRO-3、Ray、LoRA 合并、量化，以及 API、webchat 与 vLLM 推理。

这些示例同时构成一套可复制的训练配方库。工程经验因此有固定载体：切换训练方法无需从空脚本开始，复杂性进入配置文件，而不散落在 shell 命令与 notebook 单元格中。新成员接手的是可修改的配方，不依赖口头传承。

## 导出目标与部署边界

examples 目录还包含 LoRA adapter 合并、模型量化、保存 Ollama modelfile，以及 chat、webchat、OpenAI 风格 API 与 vLLM 推理。训练结果在这一框架中被视为进入推理、部署、API 与量化流程的工件，checkpoint 保存并非终点。

训练系统的脱节常出现在这一环节：训练可以完成但导出失败；导出可以完成但推理模板错误；推理后端无法读取训练得到的权重格式。各阶段分别报告成功，整体无法交付可用模型。LoRA adapter 合并与量化决定后续哪些服务能够加载权重以及加载速度；将未合并的 adapter 交给不支持 adapter 的服务，与先合并基座再导出，得到的是不同的交付物。

判断一条训练链是否成熟，可选取任一 checkpoint 追溯其模板、数据声明与导出目标。能够回答说明信息已经记录在配置中；无法回答说明信息依赖个人记忆，人员变动后链路会中断。

## 四层协同与诊断方式

| 层 | 统一的对象 | 错配后的表现 |
|---|---|---|
| dataset | 原始数据格式与元信息 | 训练语义在无报错情况下偏移 |
| template | 训练与推理共享的消息协议 | 回答偏离、工具调用格式错误 |
| recipe | 可重复执行的训练配置 | 经验分散、结果难以复现 |
| export | checkpoint 到可部署工件 | 训练完成但无法上线 |

四层需要同时正确才能形成可用链路。链路变长带来的代价是定位问题需要沿数据、模板、配方与导出逐层回查，而不能只阅读一个脚本；相应收益是结论能够保留，后续维护不依赖推测。

## 要点

- 数据格式声明决定角色与轮次如何被解释，加载成功不代表训练语义正确。
- 模板一致性要求覆盖训练、推理与界面配置三处，缺失单一事实来源时错配难以发现。
- examples 目录承担训练配方库的职责，使经验以配置形式复用。
- 导出目标决定权重文件能否被指定推理后端加载，合并与量化属于交付步骤。
`;export{e as default};
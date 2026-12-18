var e=`---
title: Dataset, template, recipe and export: four protocol layers in a fine-tuning chain
date: 2026-09-04
category: ai-basics
summary: How dataset declarations, chat templates, training recipes and export targets determine whether a fine-tune ships, and why mismatches fail quietly.
tags: [framework, training, fine-tuning, llama-factory, dataset, template, export]
keywords: [LLaMA-Factory, dataset declaration, chat template, training recipe, model export]
draft: false
---

The model finishes training, the loss curve converges, and the first production conversation answers a different question. Investigation shows that training used the model's own chat template while the serving layer joined messages by default. No exception was raised; the protocol between training and inference failed.

This class of failure is more common in fine-tuning projects than a misconfigured learning rate and much harder to detect. A learning rate error surfaces in the loss curve quickly. A protocol mismatch may execute normally until a user asks the first question. LLaMA-Factory brings the layers that fork most easily into one entry: data format, chat template, training recipe and export target.

## Dataset declarations and format parsing

The data documentation defines two main formats, alpaca and sharegpt, and lists json, jsonl, csv, parquet and arrow files. A \`dataset_info.json\` entry describes file_name, formatting, ranking, columns and tags. This declaration method forces the user to answer which format the data uses, which column maps to which role, whether the data is preference data, whether it contains multimodal information, and how it should be converted into one training semantics.

A wrong format declaration usually does not alter control flow, but it alters interpretation. The same JSON carrying instruction / input / output fields versus nested conversations follows different parsing paths under alpaca and sharegpt. The first usually represents single-turn question answering; the second encodes roles in nested structures. Consider declaring sharegpt data as alpaca. If field names do not match, loading raises an error; if the fields happen to be compatible or the data has been preprocessed, the run may complete without error, while a system message is treated as ordinary user text and a multi-turn history is compressed into one turn. Loss still decreases, but the training objective has shifted.

Data ingestion is handled by an internal data engine rather than by exposing \`datasets.load_dataset\` directly. \`DataArguments\` specifies sources, dataset_info is read, \`load_dataset\` is called, converter modules normalize the format, and both streaming and non-streaming modes are supported. The value of the unified engine is that multi-source ingestion, format conversion and sampling follow one set of rules.

## Chat templates as a training-inference protocol

One line in the README deserves separate record: **Remember to use the SAME template in training and inference.** The requirement is not an operational hint but a consistency constraint between the training and inference protocols.

For chat and instruct models, the template determines how messages are serialized and how the system, user, assistant and tool call roles are encoded, and therefore whether the training distribution matches the inference distribution. A mismatch typically does not crash the process. It produces answers off the question, malformed tool calls, and inference behavior inconsistent with training.

The template therefore sits between data and model as a protocol layer, above data cleaning and export configuration. The problem becomes harder when no single source of truth exists: a training script holds one copy, the serving launch arguments hold a second, and the Web UI dropdown holds a third. If any two differ, the model receives an input distribution absent from training; the three copies are usually maintained by different people at different times.

## The examples directory as a recipe library

The examples directory contains a large set of directly usable recipes: LoRA SFT, LoRA DPO, reward modeling, KTO, QLoRA, full-parameter fine-tuning, DeepSpeed ZeRO-3, Ray, LoRA merging, quantization, and API, webchat and vLLM inference.

These examples also form a library of reproducible training recipes. Engineering experience gains a fixed carrier: switching methods does not start from an empty script, and complexity moves into configuration files rather than shell commands and notebook cells. A new member inherits a recipe that can be edited.

## Export targets and deployment boundaries

The same directory includes LoRA adapter merging, quantization, saving an Ollama modelfile, and chat, webchat, OpenAI-style API and vLLM inference. In this framework the training result is an artifact headed into inference, deployment, API access and quantization; saving a checkpoint is not the end of the process.

Training systems most often disconnect at this boundary: training completes but export fails; export completes but the inference template is wrong; the inference backend cannot read the weight format produced by training. Each stage reports success while the combined chain delivers no usable model. LoRA adapter merging and quantization decide which services can load the weights and how fast. Handing an unmerged adapter to a service that does not support adapters, versus merging it into the base model first, produces two different deliverables.

A cheap test for the maturity of a training chain is to select any checkpoint and trace its template, data declaration and export target. If the answer is recorded in configuration, the chain is connected. If the answer depends on memory, the chain breaks when personnel change.

## Coordinating the four layers

| Layer | What it unifies | Symptom when mismatched |
|---|---|---|
| dataset | raw data format and metadata | training semantics drift without errors |
| template | message protocol shared by training and inference | off-topic answers, malformed tool calls |
| recipe | reproducible training configuration | scattered experience, non-reproducible runs |
| export | checkpoint to deployable artifact | training finishes but the model never ships |

All four must be correct at the same time to form a usable chain. The cost of a longer chain is that diagnosis proceeds layer by layer through data, template, recipe and export rather than through one script; the benefit is that findings persist and maintenance no longer depends on speculation.

## Key points

- A dataset declaration determines role and turn interpretation; loading successfully does not imply correct training semantics.
- Template consistency must cover training, serving and interface configuration; without a single source of truth, mismatches are hard to find.
- The examples directory functions as a recipe library, making experience reusable as configuration.
- Export targets determine which serving backends can load the weights; merging and quantization are delivery steps.
`;export{e as default};
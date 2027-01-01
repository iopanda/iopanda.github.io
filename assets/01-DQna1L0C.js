var e=`---
title: Pretraining objectives and the experiment contract
date: 2026-09-02
category: ai-basics
summary: Defines the autoregressive pretraining objective, the scale tiers and the experiment contract that fixes data, budget and acceptance criteria before training.
tags: [model-pretraining]
keywords: [pretraining, autoregressive language model, foundation model, experiment contract, training budget]
draft: false
---

Pretraining consumes large volumes of unlabelled text and trains a model to predict the next token from the preceding context. The product is a foundation model: it captures the statistical regularities of language and some general knowledge, but it has not been optimised for a specific task. Supervised fine-tuning and preference alignment, such as RLHF or DPO, follow in later stages, and only then does the model take the form of a usable assistant.

Separating language modelling from instruction following frames the engineering decisions that follow. The scope of this unit is a teaching-scale Mini GPT. Its purpose is to reproduce the complete path from raw text to generation and evaluation, not to compete with commercial models. Before implementation, the object of training, the data, the budget and the success criterion have to be fixed.

## The autoregressive objective

Given a token sequence $x_1,\\dots,x_N$, an autoregressive language model predicts the next token at every position. Training minimises the cross-entropy loss:

$$
\\mathcal{L}(\\theta)=-\\frac{1}{N}\\sum_{i=1}^{N}\\log p_\\theta(x_{i+1}\\mid x_{\\le i})
$$

Here $\\theta$ is the parameter vector and $N$ is the number of tokens. A falling loss means the model predicts the training distribution more accurately; on its own it does not establish generalisation, instruction following or safety. Validation loss, computed on fixed data that never enters gradient updates, is a better first quantitative criterion than a single generation. A single sample depends on the prompt, sampling temperature and random seed, so an accidental output can be mistaken for capability.

The objective constrains conditional probabilities only. Scaling parameters, data and compute reduces loss according to scaling laws, but this empirical trend does not replace assessment of efficiency, data quality or downstream behaviour.

## Scale tiers and the complete pipeline

Different tiers place different demands on engineering, and the boundaries matter:

| Tier | Typical scale | Requirement in this unit |
|---|---|---|
| Teaching Mini GPT | millions of parameters, MB to GB of text, one GPU or a CPU | build it, fully reproducible |
| Small open model | hundreds of millions of parameters, tens of GB, multi-GPU optional | understand the plan and the cost |
| General foundation model | 7B+ parameters, TB of data, large clusters | understand the methods, do not train one |

The first tier is the only one built here, but shrinking the scale leaves the structure intact:

\`\`\`mermaid
flowchart LR
    A[raw text] --> B[tokenizer]
    B --> C[DataLoader]
    C --> D[decoder-only Transformer]
    D --> E[training loop]
    E --> F[checkpoint]
    F --> G[generation and evaluation]
\`\`\`

This pipeline is isomorphic to large-scale training; the differences lie in data volume, parameter count, hardware and engineering overhead. It is reasonable to treat the teaching implementation as a reduced version, but tokenisation, batching, checkpoints, evaluation and configuration records cannot be skipped. All work should happen in one empty project, with a file created and run whenever it is introduced, so the result is a working project rather than a collection of fragments.

## The experiment contract and scope

The main risk in a training experiment is retrospective explanation: a run declares success without saying which data was used, how many steps ran, or why the result counts as valid. An experiment card fixes those answers before training starts:

| Item | Example |
|---|---|
| Dataset | Shakespeare character-level text, or a licensed public corpus |
| Task | predict the next character or token from the prefix |
| Model | 4 decoder layers, hidden size 128, 4 attention heads |
| Hardware | local CPU or a single GPU |
| Budget | under two hours of training, memory within the available limit |
| Metric | validation loss falls; a fixed prompt produces readable output |

Metrics in the contract must be testable. "Output resembles a commercial product" is not a checkable criterion; a validation-loss curve, deterministic outputs for fixed prompts and known failure cases are. The contract should also state non-goals: a full RLHF production pipeline, thousand-GPU distributed clusters, commercial corpus procurement and internet-scale data governance lie outside this unit and belong to fine-tuning, systems and data governance modules.

## Environment and configuration baseline

An empty directory is the starting point. Confirm Python 3.11 or newer, then create the directory structure and a virtual environment:

\`\`\`bash
python --version
mkdir minigpt-course
cd minigpt-course
python -m venv .venv
mkdir -p data/raw data/processed data/tokenized artifacts src configs runs reports eval
\`\`\`

Activate the environment; a prompt showing \`(.venv)\` indicates success:

\`\`\`bash
# macOS / Linux
source .venv/bin/activate
# Windows PowerShell, run only this line
.venv\\Scripts\\Activate.ps1
\`\`\`

Install the minimal dependencies for this stage and verify the installation through an import check:

\`\`\`bash
python -m pip install --upgrade pip
pip install torch tokenizers pyyaml numpy
python -c "import torch, tokenizers, yaml; print('torch=', torch.__version__); print('device=', 'cuda' if torch.cuda.is_available() else 'cpu')"
\`\`\`

A \`cpu\` result means CPU is selected; it is normal device selection, not an error. The pipeline runs without a GPU, only more slowly, and the procedure should not be shortened because of the delay.

Write the configuration to \`configs/minigpt.yaml\`. YAML indentation is syntax, so only spaces are used:

\`\`\`yaml
seed: 42
run_name: alice-bpe-v1
data_dir: data
tokenizer_path: artifacts/tokenizer.json
model:
  context_length: 128
  d_model: 128
  n_heads: 4
  n_layers: 4
training:
  batch_size: 16
  learning_rate: 0.0003
  max_steps: 1000
  eval_every: 100
  checkpoint_every: 250
\`\`\`

## Cost structure and scaling order

Parameters, context length and data volume increase cost through different mechanisms. Doubling parameters roughly doubles forward and backward compute per step. Increasing context length makes self-attention cost grow with the square of length. Increasing data, with batch size and epochs fixed, increases training time linearly. These relations set the order of growth: validate the whole pipeline on a tiny model and corpus first, then raise parameters, context and data gradually, so a long run never begins on unverified code.

Each run must record the random seed, configuration, data version and dependency versions. Without them, a result that looked successful quickly becomes irreproducible. A run is legitimate only when one paragraph can state its compute cost, where its artefacts live and what justifies success; without that statement, the hardware time produces no usable evidence.
`;export{e as default};
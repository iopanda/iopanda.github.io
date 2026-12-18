var e=`---
title: Components of reproducibility and experiment tracking
date: 2026-09-02
category: ai-basics
summary: Examines the limits of a fixed random seed and shows how configuration, input manifests, environment snapshots, metrics and a one-page report form an auditable record.
tags: [model-pretraining, reproducibility]
keywords: [reproducibility, random seed, experiment tracking, data manifest, checkpoint]
draft: false
---

Reproducibility means that, given the same inputs — data, code, configuration and environment — another experimenter can rerun the work from the record and obtain sufficiently close results; if the results differ, the record supports tracing the difference to a specific cause. A note that says only "it ran" does not meet that standard, because it leaves no evidence to check.

Pretraining commonly runs for thousands of iterations, and a change in data, code, environment or hardware can alter the final checkpoint and the generated output. Without records, two basic questions have no answer: is this run better than the last, and what produced the improvement? The conclusion remains an impression that loss seemed to fall. Reproducibility turns the experiment into an auditable object whose numeric differences can be traced item by item.

## Limits of the random seed

\`seed: 42\` fixes the initial state of the random number generator. Its influence covers parameter initialisation, the order in which data is shuffled and dropout masks. A run depends on additional factors:

| Factor outside the seed | Example | Consequence |
|---|---|---|
| Data version | cleaning script edited, file replaced | inputs change while a loss curve can still be drawn |
| Code | commit never saved, sampling logic modified | different output with no basis for attribution |
| Dependency environment | PyTorch upgrade, CUDA version change | numeric differences from identical code |
| Hardware | CPU versus GPU, different GPU models | different float accumulation order |

The run output can be treated as a function of several inputs:

$$
C=F(D,K,G,E,H)
$$

Here $D$ is data, $K$ is code, $G$ is configuration, $E$ is software environment and $H$ is hardware; the seed is one field of $G$. PyTorch documentation states that bitwise consistency is not guaranteed across versions, platforms or CPU and GPU, and some CUDA operators may produce differences even with the same seed because their implementations are non-deterministic. The aim is therefore traceable settings and artefacts plus acceptable consistency inside a fixed environment; bitwise reproduction is not a reasonable promise.

## Configuration as the single entry point

When hyperparameters are scattered through code, every run is "about the same" and the source of a difference cannot be named. Gathering every parameter that can change the conclusion into one YAML file makes the difference between two experiments a diff between two files. Data paths, evaluation frequency and checkpoint frequency affect conclusions and belong in the same file; recording only the learning rate is insufficient.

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

The launch command belongs in the report as well:

\`\`\`bash
python -m src.train --config configs/minigpt-v1.yaml --run-dir runs/minigpt-v1
\`\`\`

Each run uses a separate directory so experiments never overwrite each other:

\`\`\`text
runs/minigpt-v1/
  config.yaml
  environment.txt
  data-manifest.json
  metrics.csv
  checkpoints/best-valid.pt
  generation.md
\`\`\`

A data manifest records at least the path, byte count and SHA-256. A hash proves the file content did not change, not that the data is legally licensed; it supplements the provenance record and cannot replace source and licence review.

## Pinning inputs and environment

Run the hash command from the project root to write fingerprints of the real inputs into the run directory. macOS and Linux provide \`shasum\`; Windows PowerShell provides \`Get-FileHash\`. The path must match the \`run_name\` in the configuration, so configuration, hashes, metrics and checkpoints from one experiment live in one directory:

\`\`\`bash
shasum -a 256 data/processed/train.txt data/processed/valid.txt artifacts/tokenizer.json > runs/minigpt-v1/input-sha256.txt
\`\`\`

\`\`\`powershell
Get-FileHash data/processed/train.txt, data/processed/valid.txt, artifacts/tokenizer.json -Algorithm SHA256 | Out-File runs/minigpt-v1/input-sha256.txt
\`\`\`

An environment snapshot records the Python version, installed packages and PyTorch/CUDA state:

\`\`\`bash
python --version > runs/minigpt-v1/environment.txt
pip freeze >> runs/minigpt-v1/environment.txt
python -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.version.cuda)" >> runs/minigpt-v1/environment.txt
\`\`\`

Both files must be opened after writing to confirm they contain content. A reviewer who receives the run directory can then check whether inputs and dependencies match before discussing loss differences; without this step, the discussion rests on guesswork.

## Metrics and controlled comparison

Logging loss, learning rate and gradient norm at every step converts training quality from an impression into analysable data. Without per-step records, a curve cannot be plotted, the step where loss becomes abnormal cannot be located, and experiments cannot be compared under controlled conditions.

CSV or JSONL is sufficient at first; an experiment platform is not required on day one. Every row includes \`run_name\` and \`step\`:

\`\`\`text
run_name,step,split,loss,learning_rate,grad_norm
minigpt-v1,100,train,5.72,0.0003,0.84
minigpt-v1,100,valid,5.81,0.0003,
\`\`\`

Change one variable per comparison. When \`context_length\` moves from 64 to 128, the rest of the configuration, the data split, the step count and the evaluation prompts should stay fixed. Varying model size, data and learning rate together makes the outcome unattributable in either direction.

Weights & Biases, MLflow and similar tools support visualisation and central storage but are not prerequisites for reproducibility. Before adopting a third-party service, confirm project visibility, team permissions, and whether restricted data, prompts or model outputs would be uploaded.

Metric files must travel with the run directory. Screenshotting a curve into a document loses exact values and context; finding the step behind a sharp spike still requires the original CSV.

## One-page report and the audit chain

A finished training run is not a finished experiment. A report compresses scattered records into one page of reviewable conclusions and answers what evidence supports the statement "a model was trained". The one-page limit is deliberate: it forces retention of the material that supports the conclusion and prevents platform screenshots from accumulating into a folder.

| Section | Content |
|---|---|
| Question and scope | a teaching-scale Mini GPT, not described as a general model |
| Data statement | source, licence, cleaning rules, split method |
| Configuration | parameter count, tokenizer, training budget, hardware |
| Selection rule | lowest validation loss, test set never consulted |
| Evidence | train and validation curves, every output for fixed prompts, known failures |
| Limits and reproduction | memorisation on small data, bias, no safety alignment; exact command and versions |

Production pretraining also requires data governance, distributed fault tolerance, privacy and safety review, which is work at a different level. This unit establishes a minimum discipline that transfers: any numeric difference can be traced item by item, and a reviewer can judge the experiment without a live interrogation. A training record that cannot justify success is, as evidence, equivalent to no record.
`;export{e as default};
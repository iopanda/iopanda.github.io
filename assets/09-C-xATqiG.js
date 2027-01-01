var e=`---
title: Ordering of parameter updates and training checkpoints
date: 2026-09-02
category: ai-basics
summary: A single parameter update follows a data dependency from forward and loss through backward, clipping and the optimizer step; a full checkpoint needs optimizer state, step count, configuration and RNG state in addition to weights to resume training exactly.
tags: [model-pretraining, training-loop]
keywords: [training loop, cross entropy loss, gradient clipping, checkpoint, optimizer state]
draft: false
---

The network now emits vocabulary scores at every position; turning it into a trainable system requires only a loop. The handful of statements inside that loop have data dependencies. Reordering them rarely raises an exception, yet it changes the semantics of optimization and makes the loss curve impossible to interpret.

A parameter update is the atomic action of training: fetch a batch, compute predictions at every position, compare them with the true next token to form a loss, backpropagate to obtain gradients, then update the parameters. Pretraining repeats this action thousands to billions of times. Every step consumes the output of the previous step, so the order is not a matter of style.

## Data dependencies in a single update

Forward must precede backward, and \`zero_grad\` must precede \`backward\`. Backpropagation computes the gradient of the loss with respect to the current parameters; updating before backpropagating yields a gradient evaluated at old parameters. PyTorch accumulates gradients by default, so omitting \`zero_grad\` mixes the previous step's gradient into the current update and corrupts its direction.

Gradient clipping must come before \`step\`. Clipping bounds the norm of the gradient about to be applied; updating first means the excessive gradient is already in the parameters. For gradient $g$ and threshold $c$, the clipped gradient is

$$
\\tilde{g} = g \\cdot \\min\\left(1, \\frac{c}{\\|g\\|_2}\\right)
$$

The optimizer sits at the end of the chain and moves parameters according to the computed gradient; it does not judge whether the objective is appropriate.

\`\`\`mermaid
flowchart LR
    A[batch x,y] --> B[MiniGPT x]
    B --> C[logits B×T×V]
    C --> D[cross entropy]
    D --> E[backward]
    E --> F[clip grad]
    F --> G[optimizer.step]
\`\`\`

For a language model, cross entropy compares predictions against the correct ids along the vocabulary dimension. The class dimension of \`F.cross_entropy\` is the last dimension, so for logits of shape \`[B, T, V]\` the least error-prone form flattens first:

\`\`\`python
import torch.nn.functional as F

logits = model(x)                       # [B, T, V]
loss = F.cross_entropy(logits.flatten(0, 1), y.flatten())
\`\`\`

A randomly initialized model usually starts near \`ln(vocab_size)\`, the entropy of guessing uniformly. That number only confirms that the forward pass has the right shapes; it is not evidence of successful training. The useful evidence is validation loss falling over time together with generation quality improving.

## Validation and observability in the loop

The training loop repeatedly fetches data, updates parameters and records state. Improvements from a single step are small; learning emerges from accumulation across iterations. The loop also carries two responsibilities that are easy to omit: periodic validation and process observability.

Periodic validation measures loss on data that never updates parameters, which indicates generalization rather than training-set fit. Observability requires printing loss and gradient norm at regular intervals so the run can be watched, interrupted and compared. Without these two practices, problems surface only after training ends.

\`model.train()\` and \`model.eval()\` switch the behavior of dropout, BatchNorm and similar modules. The current MiniGPT has no dropout, but validation should still call \`eval()\` together with \`torch.no_grad()\`: the former disables training-time stochastic behavior, the latter avoids building a computation graph and reduces memory use, ensuring that validation loss contains no randomness specific to training.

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

Device, hyperparameters and random seed belong in code or configuration. Implicit state tied to the runtime environment makes the same code produce different curves on different machines. The code above omits mixed precision so that numerical behavior on both CPU and GPU remains readable.

## Checkpoint contents and resume semantics

A checkpoint is a state snapshot saved periodically during training. Pretraining often lasts days to months, and a power cut, timeout or out-of-memory failure can terminate the process; restarting from zero is unacceptably expensive. Checkpoints also support experiment comparison and recovery from regressions.

Saving only \`model.state_dict()\` produces inference weights: they can be loaded to generate text but cannot reproduce the training trajectory exactly.

| Saved item | Purpose | Consequence of saving weights only |
|---|---|---|
| model weights | parameters learned so far | usable for inference, insufficient for resumption |
| optimizer state | AdamW's first and second moments, the statistical memory of past gradients | optimizer state resets and the loss curve develops a discontinuity |
| step counter | aligns logs and the learning-rate schedule | the continuation point is unknown |
| config and tokenizer path | rebuilds architecture and data flow | the same model cannot be reconstructed elsewhere |
| RNG state | reproduces the subsequent data order | later curves cannot match exactly |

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

A common cadence writes a historical checkpoint every fixed number of steps, such as \`checkpoints/step-000500.pt\`, and maintains a separate \`best-valid.pt\` that is overwritten only when validation loss reaches a new minimum. Test loss should not select the best checkpoint: once the test set influences model selection it loses its independence and can only be reserved for the final report.

Deserializing an untrusted \`.pt\` file with \`torch.load\` carries a code-execution risk, so loads should pass \`weights_only=True\`.

## Assembling a minimal training program

The following program depends on \`src/data.py\` and \`src/model.py\` and must run from the project root.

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

For the first run, set \`max_steps\` to 20 and confirm that \`metrics.csv\` and a checkpoint appear before restoring it to 1,000. A \`No module named src\` error means the command was not run from the project root; an empty validation loader calls for lowering \`batch_size\` first.

Resuming requires loading the checkpoint after the optimizer is created and before the loop begins:

\`\`\`python
resume = Path("runs") / cfg["run_name"] / "checkpoints/latest.pt"
start_step = 0
if resume.exists():
    saved = torch.load(resume, map_location=device, weights_only=True)
    model.load_state_dict(saved["model_state"])
    start_step = saved["step"]
    print("resuming from", start_step)
\`\`\`

Then change \`range(1, t["max_steps"] + 1)\` to \`range(start_step + 1, t["max_steps"] + 1)\`. The \`latest.pt\` in this program does not include optimizer state, so it performs weight recovery rather than an equivalent resume; exact resumption requires the \`save_checkpoint\` and \`load_checkpoint\` pair above with \`optimizer_state\` stored. Verification is straightforward: run 20 steps, change \`max_steps\` to 30 and run again; the terminal must print \`resuming from 20\`.

## Diagnosing training curves

| Symptom | Usual meaning | Check first |
|---|---|---|
| train and valid both fall | parameters are updating effectively | continue to the planned budget |
| train falls, valid rises | overfitting or validation leakage | stop selection, inspect the data split |
| loss is NaN | numerical instability | learning rate, data id range, gradient norm |
| both barely change | the model is not learning effectively | label shifting, whether parameters update, learning rate |
| valid clearly below train | dropout during training or distribution shift | confirm eval mode, audit the data |

A falling loss shows only that the training objective decreases; it does not prove generalization and cannot rule out memorization of the training data. Later evaluation should use fixed prompts and held-out samples for qualitative inspection and report results on an independent test set.

A minimum deliverable experiment contains configuration, a fixed random seed, logs, training and validation loss, the latest checkpoint and the best validation checkpoint. Together these answer four questions: which settings were used, whether parameters update, whether generalization improves, and whether training can continue from an interruption.
`;export{e as default};
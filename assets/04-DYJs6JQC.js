var e=`---
title: Permission risk and isolation boundaries of code-execution tools
date: 2026-09-03
category: ai-basics
summary: Code-execution tools let a model author an entire program; its real authority belongs to the host process, which isolation, timeouts, network denial, truncation and approval must contain.
tags: [ai-agent, tool-use, code-execution]
keywords: [code execution, sandboxing, container isolation, resource limits, defence in depth]
draft: false
---

Running model-generated code hands the host process's authority to a single model output. The difference between a code-execution tool such as \`run_python\` and an ordinary function tool is structural: the latter exposes a developer-written function whose arguments the model fills in, while the former accepts an entire program written by the model and executed by the application. Once that program runs, what it may do is fixed by the process that executes it, not by the capabilities declared when the tool was registered.

## Where the authority comes from

An ordinary tool has a capability boundary set by its implementation: arguments pass schema validation and enter a fixed function body. A code-execution tool has no such boundary. The program can reach the filesystem, the network, environment variables, and the standard library, and it can invoke system commands. "Code is permission" is therefore a description of the process capability model rather than a figure of speech. Analytical tasks prefer this tool precisely because general computation and destructive power come from the same mechanism; the threat and the value share an origin, so disabling the tool does not remove the risk.

## Damage surface and its causes

| Shape of the code | Consequence | Category |
|---|---|---|
| \`os.remove(...)\`, \`shutil.rmtree(...)\` | data and files deleted | integrity |
| \`socket\` to an external host, \`requests.get(...)\` | exfiltration, use as a pivot | exfiltration and lateral movement |
| \`while True: pass\`, huge array allocation | CPU or memory exhausted | denial of service |
| rewriting \`~/.bashrc\` or \`/etc/cron.d/\` | persistent backdoor that survives reboot | persistence |
| reading \`~/.ssh\` or keys in environment variables | credential theft | exfiltration |

Model-written code carries higher risk than human-written code for three reasons. Malicious patterns appear in the training corpus, so the model can reproduce them. Indirect injection can steer it toward a specific payload. And even without an adversary, a hallucinated API call or a bad path join can overwrite a file. The second risk is routinely underestimated: no one attacks anything, one \`Path\` join is wrong, and the write lands outside the workspace.

## There is no boundary inside the process

The common instinct is to restrict the interpreter, for example \`exec(code, {"__builtins__": {}})\`, removing the builtins. This cannot form a boundary. Python's object model offers too many escape routes: walking \`object.__subclasses__()\` reaches arbitrary classes, and \`__globals__\` recovers the removed builtins. The conclusion is explicit: there is no security boundary inside a process. Blocking a file deletion has to happen at the filesystem layer; blocking an outbound connection has to happen at the network layer. A sandbox must sit at a process or system boundary — a container or a micro-VM — rather than an allowlist inside the same interpreter.

## Five mitigations

| Mitigation | Blocks | Mechanism |
|---|---|---|
| isolated container | system damage, persistence | Docker or micro-VM, read-only root filesystem, non-root user, one writable temp directory |
| timeouts and resource caps | infinite loops, memory blowups | hard timeout, memory cap, process cap, kill on expiry |
| no network | exfiltration, internal probing | no interface and no DNS by default; explicit outbound proxy allowlists only |
| output truncation | oversized replies, context pollution | cap stdout and stderr at a few KB and mark the cut |
| human approval | unauthorised actions | writes outside the workspace, package installs, and outbound traffic require approval |

A local demo can implement the workspace, timeout, and truncation controls first:

\`\`\`python
# safe_runner.py -- executor with workspace, timeout and truncation (demo)
import subprocess
import tempfile
from pathlib import Path

MAX_OUT = 4096        # output cap in bytes
TIMEOUT_SEC = 20      # hard timeout in seconds


def run_code(code: str, data_dir: Path) -> dict:
    """Run model-generated code in a temp workspace; return truncated output."""
    with tempfile.TemporaryDirectory(prefix="sandbox_") as tmp:
        work = Path(tmp)
        (work / "data").symlink_to(data_dir.resolve())   # data exposed read-only
        script = work / "task.py"
        script.write_text(code, encoding="utf-8")
        try:
            proc = subprocess.run(
                ["python3", str(script)],
                cwd=work, capture_output=True, text=True,
                timeout=TIMEOUT_SEC,
            )
        except subprocess.TimeoutExpired:
            return {"ok": False, "error": f"killed after {TIMEOUT_SEC}s", "stdout": ""}
        return {
            "ok": proc.returncode == 0,
            "stdout": proc.stdout[:MAX_OUT],
            "stderr": proc.stderr[:MAX_OUT],
        }
\`\`\`

Reads and writes stay inside the temporary workspace, the timeout kills the process, and output is truncated before it goes back. That is enough to observe timeout and reply control, but production still needs container isolation and network denial. Two limits also deserve attention: the read-only symlink prevents accidental modification of the source data, yet it cannot stop data from being read and sent elsewhere; and it cannot block an absolute-path write, because the child process inherits the host's permissions. That gap is exactly the difference between the demo and a real deployment.

## Production shape

The published description of OpenAI Code Interpreter is a useful template: code runs in an isolated container, has no network by default, and the environment is destroyed when the session ends, with limits on runtime and memory. One-shot execution, no network, and resource limits are guaranteed by the platform. A minimal self-hosted alternative works the same way. Use a slim image, disable networking with \`--network none\`, cap resources with \`--memory\` and \`--cpus\`, run as a non-root user, keep the root filesystem read-only, and mount only a read-only data volume plus one temporary writable directory. Generated code runs inside the container and returns only through stdout. Leaving ssh, curl, and gcc out of the image reduces the number of components that can be exploited.

## Limits and common misconceptions

The goal of a sandbox is to reduce risk to an acceptable level, not to zero. Both container escapes and interpreter escapes have occurred. Sensitive data should either stay outside the sandbox or be redacted before it enters. Network denial cannot be the only layer either: if any layer is bypassed, another must remain behind it, which is what defence in depth means.

Timeouts should distinguish one run from a whole task: a legitimate analysis may take more than 30 seconds, so raise the per-run limit, or have the code write intermediate results to files and execute in several passes. Truncation can discard the critical end of a result, so require the code to write the full output to a workspace file and retrieve it with a read-only tool. Returned stderr is input as well; it can contain hostile text taken from the data and must be treated as untrusted. When debugging, identify the symptom first. Frequent timeouts: rule out an infinite loop, then check whether the data exceeds the budget. A write failing with a permission error usually means the root filesystem is read-only or the process is running as root. If the model keeps using absolute paths, pass the workspace path through an environment variable and state in the system prompt that all paths are relative to the workspace.

## Key points

- A code-execution tool's authority comes from the host process, not from declarative capability lists.
- Interpreter restrictions inside a process are not a security boundary; isolation belongs at the filesystem and network layers.
- Isolation, timeouts, network denial, truncation, and human approval should be combined.
- A sandbox reduces the size of a loss but does not eliminate escapes or data exfiltration.
`;export{e as default};
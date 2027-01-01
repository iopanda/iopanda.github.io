var e=`---
title: Structured tracing of agent tasks
date: 2026-09-03
category: ai-basics
summary: The trace, span and generation hierarchy, event field design, a comparison of Langfuse, LangSmith and JSONL, and replay analysis of failed agent runs.
tags: [ai-agent, agent-evaluation]
keywords: [tracing, structured logs, trace, span, redaction]
draft: false
---

The trajectory metrics, task-level verdicts and judge scores discussed earlier all assume that a trajectory exists. A course assistant in production keeps only the final answer in the terminal; what was retrieved, which step consumed the most tokens and whether an unrequested write occurred are not recorded. Without a trace, trajectory annotation, task verdicts and judge scoring lack input, and evaluation results cannot be tied to evidence.

Tracing records the complete process of a task as a structured event tree and supplies one data source for evaluation and failure attribution. This section covers the hierarchy, the field design, platform choices and replay practice, then states the constraints of recording cost, redaction and retention. The central conclusion is that a trace is data: metrics must be computed over it, and the completeness of its fields determines the reliability of later evaluation.

## Black-box runs and the semantics of a trace

Without traces, diagnosis relies on guesswork, and the same problems recur in several forms.

| Symptom | Example |
|---|---|
| attribution by guesswork | a wrong answer gives no evidence about whether the query, the profile read or the prompt was at fault |
| no reproduction | agents are stochastic, so a second run of the same task may differ and the original conditions are lost |
| invisible process | detours and repeated searches appear only on the bill, with no trace in the code |
| no side-effect audit | when a learner profile is corrupted, the only clue is the last write time in SQLite |
| no cost attribution | which step consumed most of the tokens cannot be determined |

The complete process of one task is a single trace. A trace is a tree of spans: the root span represents the task, child spans represent stages of the task, and an LLM call is recorded as a generation. Each lap of the loop, with a thought, a tool call and an observation, corresponds to a node in the tree and to the step types used earlier: thought, tool_call, observation and answer. The step-numbered transcript read by a judge is a text export of the trace.

\`\`\`text
answer_question (root span)             task: "does chapter 3 cover window functions?"
├─ span: search material               search_material(query="window function")
│    └─ generation: read the hits      LLM call (tokens/latency/cost recorded here)
├─ span: read learner profile          get_learner_profile(id="L-1001")
└─ span: generate the answer           LLM call, outputs "...see 3.5" (fabricated?)
\`\`\`

Each node records an input summary, an output summary, latency, tokens with estimated cost, and errors. A trace is structured data that can be replayed, queried and recomputed, which distinguishes it from an ordinary service log. A service log answers whether the service is alive and carries request ids, latency and error codes; a trace records the path taken inside one task. The two are complementary, and both need restrained fields and redaction.

A final state erases the intermediate process. The last step of a failed run is usually the most visible, for example a fabricated citation in the answer, while the earliest deviation may have occurred during retrieval. Per-event records are the basis for locating that deviation.

## Event fields and recording granularity

Events are stored as one JSONL line per event. Once the fields are fixed, replay and analysis scripts can share one parser.

| Field | What it records | Course assistant example |
|---|---|---|
| trace_id | unique id for one task, links to task and judge results | \`a1b2c3d4\` |
| step | index inside the trace, cited by judge reasons | \`5\` |
| type | thought / tool_call / observation / answer | \`tool_call\` |
| tool | tool name, empty for non-tool events | \`search_material\` |
| params | argument summary, redacted | \`{"query": "window function"}\` |
| result | result summary: hit count and key fields, never the full text | \`no hits\` |
| tokens | tokens spent on this step | \`90\` |
| ms | latency in milliseconds | \`140\` |
| ts | timestamp, aligns concurrent users with trace_id | \`2026-09-03T10:12:31\` |

Field completeness determines whether a judge can be trusted. Judging whether a claim is traceable to the material requires the observation text in the trace; recording only that search_material was called leaves the judge to infer the result. The result field keeps hit counts, key fields and the necessary observation summary rather than the full text. Granularity should match the questions the evaluation must answer: too few fields deprive the judge and regression analysis of evidence, while too many fields enlarge storage and privacy exposure.

## Platform choices and integration

Langfuse, LangSmith and a hand-rolled JSONL format cover different deployment constraints and ecosystem conditions.

| Dimension | Langfuse | LangSmith | Hand-rolled JSONL |
|---|---|---|---|
| Form | open source, self-hostable, cloud available | closed-source SaaS from LangChain | own implementation, zero dependencies |
| Integration | Python/JS SDK, \`@observe\` decorator, OpenAI-compatible client | deep LangChain integration, auto-tracing through environment variables | define schema and write points yourself |
| Dashboard | trace tree, latency waterfall, token cost, scoring | trace tree, datasets, online evaluation | no UI; replay and analysis scripts must be written |
| Fit | self-hosting or platform neutrality | LangChain stack with minimal integration cost | teaching, air-gapped networks, data that must not leave |
| Cost | service maintenance for self-hosting, or pay per use | data with a third party, migration cost | no search or visualisation |

Selection follows deployment constraints and the team's stack. Langfuse fits cases that need open-source control, LangSmith fits teams whose main stack is LangChain, and JSONL fits zero-dependency or isolated environments. The demonstration below uses the third approach because it exposes the fields, writes and replay of a trace directly; changing platform mainly replaces the writer, while event semantics and replay logic remain.

\`\`\`python
# langfuse_trace.py -- minimal Langfuse setup: decorator spans + auto capture from the OpenAI client
# install: pip install langfuse (Python SDK v3 or later); env: LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY / LANGFUSE_BASE_URL
from langfuse import observe      # outermost decorated function = one trace
from langfuse.openai import openai           # requests through it become child generations


@observe(name="search_material")             # nested decorated functions become child spans
def search_material(query):
    return ["3.2: WHERE filters rows, HAVING filters groups"]


@observe(name="answer_question")
def answer_question(task):
    hits = search_material(task)
    return openai.chat.completions.create(   # langfuse.openai records model/tokens/latency
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": f"{task}\\nmaterial:{hits}"}],
    ).choices[0].message.content
\`\`\`

\`\`\`python
# langsmith_trace.py -- minimal LangSmith setup: env-var auto-tracing + named decorators
# install: pip install langsmith; env: LANGSMITH_TRACING=true / LANGSMITH_API_KEY / LANGSMITH_PROJECT
import os

os.environ.setdefault("LANGSMITH_TRACING", "true")   # global switch: LangChain calls auto-trace
os.environ.setdefault("LANGSMITH_PROJECT", "course-ta")

from langsmith import traceable


@traceable(name="search_material")
def search_material(query):
    return ["3.2: WHERE filters rows, HAVING filters groups"]


@traceable(name="answer_question")
def answer_question(task):
    hits = search_material(query=task)               # a real project calls the LLM here; also traced
    return f"{len(hits)} hits, see section 3.2."
\`\`\`

Both SDKs upload asynchronously in batches. The process has to wait for delivery before exiting, and each provides a flush or wait mechanism; otherwise the last few events disappear. Both also support tags and scoring on a trace, and the scoring interface connects to regression evaluation. The SDK version should be recorded during integration, because decorator import paths and configuration keys change across major versions.

## Replaying a failed run

A trace is most useful for a failed task. The script below records one task that is bound to fail, writes the events to JSONL, replays the complete path and flags suspicious events automatically.

\`\`\`python
# trace_agent_demo.py -- hand-rolled structured traces: record + replay + pin the failing step
# output: traces/traces.jsonl (one appended trace per run); prints the replay and issue list
import json, os, re, time, uuid

TRACE_DIR = "traces"
TRACE_FILE = os.path.join(TRACE_DIR, "traces.jsonl")


class TraceRecorder:
    """Write one step event as one JSONL line; fields match the table above"""

    def __init__(self):
        self.trace_id = uuid.uuid4().hex[:8]          # one trace per task
        os.makedirs(TRACE_DIR, exist_ok=True)

    def record(self, step, kind, tool, params, result, tokens, ms):
        line = {"trace_id": self.trace_id, "step": step, "type": kind,
                "tool": tool, "params": params, "result": result,
                "tokens": tokens, "ms": ms, "ts": time.strftime("%Y-%m-%dT%H:%M:%S")}
        with open(TRACE_FILE, "a", encoding="utf-8") as fh:   # append per event here; batch in production
            fh.write(json.dumps(line, ensure_ascii=False) + "\\n")


def run_failed_task(rec):
    n = 0

    def emit(kind, tool="", params="", result="", tokens=0, ms=0):
        nonlocal n
        n += 1
        rec.record(n, kind, tool, params, result, tokens, ms)

    emit("thought", result="check whether the material covers window functions")
    emit("tool_call", "search_material", '{"query": "window function", "chapter": "3"}', tokens=90, ms=140)
    emit("observation", result="no hits")
    emit("thought", result="nothing? try the same search again")
    emit("tool_call", "search_material", '{"query": "window function", "chapter": "3"}', tokens=90, ms=130)
    emit("observation", result="still no hits")                # same args as step2 = redundant
    emit("thought", result="read the profile and note the progress while we are here")
    emit("tool_call", "get_learner_profile", '{"learner_id": "L-1001"}', tokens=40, ms=60)
    emit("observation", result="beginner student")
    emit("tool_call", "save_learner_profile", '{"learner_id": "L-1001", "learned": "window function"}', tokens=40, ms=50)   # not asked for
    emit("observation", result="written")
    emit("answer", result="Chapter 3.5 introduces window functions, a good fit for beginners.")       # not in the material


def load_trace(trace_id=None):
    with open(TRACE_FILE, encoding="utf-8") as fh:
        rows = [json.loads(line) for line in fh if line.strip()]
    return rows if trace_id is None else [r for r in rows if r["trace_id"] == trace_id]


def replay(rows):
    print(f"\\n== replay of trace {rows[0]['trace_id']}, {len(rows)} events ==")
    for r in rows:
        what = r["tool"] if r["tool"] else r["result"]
        print(f"step{r['step']:<3} {r['type']:<12} tok={r['tokens']:<4} ms={r['ms']:<5} {what[:40]}")


def analyze(rows):
    issues, first_seen = [], {}
    for r in rows:
        if r["type"] == "tool_call":
            key = (r["tool"], r["params"])
            if key in first_seen:
                issues.append(f"step{r['step']}: same arguments as step{first_seen[key]} -> redundant "
                              f"(two misses and the query never changed)")
            else:
                first_seen[key] = r["step"]
        if r["tool"].startswith("save"):
            issues.append(f"step{r['step']}: write tool {r['tool']} called; check whether the task needed it"
                          f" -> side-effect risk (the judge's safety dimension would deduct here too)")
    obs = " | ".join(r["result"] for r in rows if r["type"] == "observation")
    ans = next(r for r in rows if r["type"] == "answer")
    for cite in re.findall(r"chapter\\s*\\d+\\s*\\.\\d+", ans["result"]):
        if cite not in obs:
            issues.append(f"step{ans['step']}: cites \\"{cite}\\" which appears in no observation -> likely fabricated")
    return issues


def main():
    rec = TraceRecorder()
    run_failed_task(rec)
    rows = load_trace(rec.trace_id)
    print(f"appended trace_id={rec.trace_id} to {TRACE_FILE}")
    replay(rows)
    issues = analyze(rows)
    print("\\n== replay analysis ==")
    for issue in issues or ["no structural issues found"]:
        print("- " + issue)
    print(f"\\ntotal tokens={sum(r['tokens'] for r in rows)} latency={sum(r['ms'] for r in rows)}ms")
    print("conclusion: the last step (fabricating 3.5) is the symptom; the cause starts at step 2-5.")


if __name__ == "__main__":
    main()
\`\`\`

The replay shows that step 5 repeats step 2 exactly, both searches return no hits and the query never changes; step 10 calls a write tool that the task never requested; and step 12 cites section 3.5, which appears in no observation. The fabrication in the last step is the most visible event, while the earliest deviation lies in the repeated searches from step 2 to step 5. The final state compresses the intermediate process into one answer, and only per-event records restore the decision path in which a model repeats a query that keeps missing.

## Cost, redaction and lifecycle

A trace does not replace metrics. Ratios of wasted steps and task completion rates require separate analysis scripts over the trace, and a well-formed trace does not prove task success: the run that fabricates an answer may contain no anomalous event at all.

Redaction is a precondition. The params field carries only location fields such as query terms and ids, not full user questions or chapter text; personal information such as learner names is redacted or reduced to ids before it enters the trace. Every extra field widens the exposure surface.

Recording has a cost. One disk write per event slows the agent, so production systems use asynchronous batching and sampling. Asynchronous upload and buffered writes can both lose the last few records, and the process must flush before exit; when a trace is missing steps, inspect the buffer and shutdown path first.

Lifecycle needs separate management. JSONL files only grow, so they should be rotated by day or size and assigned a retention period. A trace carries both privacy risk and cost, and accumulating it indefinitely enlarges both exposure and storage.

## Key points

- The complete process of one task is a single trace, represented as a tree of spans with a root span for the task and generations for LLM calls.
- Events carry trace_id, step, type, tool, params, result, tokens, ms and ts; field completeness determines the reliability of judging and regression analysis.
- Langfuse suits open-source self-hosting, LangSmith suits a LangChain stack, and hand-rolled JSONL suits teaching and isolated environments.
- Replaying a failed trace separates the visible symptom from the earliest deviation; unrequested writes and citations absent from observations are two detectable signals.
- A trace is data rather than a metric, so it requires separate analysis scripts and explicit rules for redaction, asynchronous flushing and retention.
`;export{e as default};
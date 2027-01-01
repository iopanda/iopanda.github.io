var e=`---
title: "The orchestrator-workers pattern: role boundaries and design principles"
date: 2026-09-03
category: ai-basics
summary: A central orchestrator decomposes tasks, dispatches specialized workers and validates structured results; tree-shaped responsibilities provide control and observability, while the orchestrator can bottleneck.
tags: [ai-agent, multi-agent]
keywords: [orchestrator-workers, task decomposition, result schema, single responsibility, orchestration bottleneck]
draft: false
---

When a student asks how their average on the chapter 3 exercises compares with the class, the request contains three jobs: look up the scores, compute the average and the gap, and turn the numbers into an answer. If one agent performs them in sequence, a numerical error in the second job can be dressed up as a credible conclusion by the third. The orchestrator-workers pattern assigns the three jobs to a central orchestrator that decomposes, dispatches, validates and assembles, while each worker carries a single responsibility. Unlike a fixed pipeline, the number of subtasks and their assignment are decided at runtime from the current input.

The sections below describe the role structure of the pattern, examine the sources of clarity, control and observability, set out three design principles covering single responsibility, explicit result schemas and orchestrator-owned decisions, and use an implementation with retriever, calculator and answerer workers to discuss common failure modes and applicability boundaries.

## Role structure of the orchestrator-workers pattern

The orchestrator (orchestrator) owns decisions: understanding the task, choosing the decomposition, judging worker results, deciding whether another round is needed, and deciding when to aggregate. Retrieval, computation and text generation are outside its scope. A worker owns execution: each covers one capability, receives an explicit subtask, returns a structured result, and does not communicate laterally with other workers.

Compared with MetaGPT's fixed role pipeline, this pattern presets no stage order. The product manager and architect can be mapped to orchestration duties, the engineer and QA to execution duties; the difference is that runtime decomposition, subtask count and scheduling order are decided by the orchestrator for the current input, and stage order can vary.

The course assistant's average-score query exhibits this structure:

\`\`\`text
  learner question
        │
        ▼
┌──────────────────┐
│   Orchestrator   │  split / dispatch / validate / merge (decides only)
└──────────────────┘
   split│      split│       split│
        ▼           ▼            ▼
┌─────────┐  ┌─────────┐  ┌─────────┐
│Worker 1 │  │Worker 2 │  │Worker 3 │  one job per worker,
│retriever│  │calculator│ │answerer │  structured results, no lateral chat
└─────────┘  └─────────┘  └─────────┘
        └──────────┬──────────┘
                   ▼ aggregate
     orchestrator validates the schema and composes the answer
\`\`\`

When a student asks for the three chapter 3 exercise scores and their standing in the class, the orchestrator splits the request into three steps: the retriever reads the grade records, the calculator computes the average and the class gap, and the answerer expresses the values in terms the student can understand.

## Structural advantages and pattern positioning

Free-form multi-agent discussion lets several roles take turns in one conversation without a fixed decision maker; speaking order, round count and termination depend on spontaneous behavior. Such a structure may produce useful exchange in open exploration, but responsibility is dispersed and rounds and cost are hard to budget.

| Dimension | Free-form multi-agent | Orchestrator-workers |
|---|---|---|
| Next-step decision maker | No fixed decision maker; relies on spontaneous turn-taking | One orchestrator, single path |
| Message volume | Grows roughly with the square of roles, with idle talk | Tree-shaped; communication only between orchestrator and workers |
| Controllability | Speaking order and rounds are hard to predict | Supports timeouts, retries and human confirmation points |
| Observability | Trace is dispersed and hard to audit | Inputs and outputs of every dispatch and return can be logged |
| Cost | Hard to bound; rounds can run away | Bounded by subtask count and roughly budgetable |

Tree structure writes responsibilities into code and role cards, so a newcomer can retell the flow after reading the code; the orchestrator is the single decision point, so worker count, human confirmation points and retry policy are configured in one place; every dispatch and return leaves an input-output record, so a fault localizes to a specific worker. All three properties follow from one structural constraint: all information passes through the orchestrator and the collaboration graph stays a tree.

| Pattern | Structure | Strengths | Weaknesses |
|---|---|---|---|
| Orchestrator-workers | Central decomposition, tree-shaped dispatch | Flexible, controllable, observable | Orchestrator is expensive; a wrong split sends the whole team off course |
| Pipeline | Fixed A → B → C relay | Fast, low-cost, stable | Rigid; changing the flow means changing code |
| Debate | Multiple positions collide, then a verdict | High quality ceiling, exposes blind spots | Slow and expensive; participants may agree with each other |

Anthropic's Building Effective Agents lists orchestrator-workers as one of its workflow patterns. Choose the orchestrator when subtasks cannot be enumerated in advance and their shape varies with the input; a pipeline is cheaper when subtask order is fixed; debate deserves consideration when answer quality depends on cross-checking multiple positions. The course assistant's task surface is broad but shallow: questions, grading, statistics and quiz generation all decompose into combinations of lookup, computation and organization, which matches the orchestrator pattern.

## Design principles

### Single responsibility per worker

A worker covers one capability: the retriever only looks up, the calculator only computes, the answerer only shapes language. A useful test is whether the worker's responsibility statement fits in one sentence without the word "and". Single responsibility brings three benefits: a shorter, more focused system prompt; a minimal tool set, since the retriever does not need a calculator; and a single candidate when a fault appears.

### Structured results and schema validation

Workers hand over structured results, for example \`{"ok": true, "scores": [85, 90, 78]}\`. The orchestrator checks fields in code and fails immediately when a field is missing or \`ok=false\`, instead of leaving the judgment to a downstream model. This convention is also the basis of inter-agent communication: fix the data shape first, then discuss transport and retry policy. The \`require()\` function in the example performs minimal schema validation so that failure surfaces at its source.

### The orchestrator owns the next step

The orchestrator does more than run a task list: it decides the number of subtasks, their recipients, whether a failed worker is retried or replaced, whether another round is warranted, and when to aggregate. The code example encodes these decisions as rules for offline execution; in a real system the orchestrator performs them through model calls. Because the decomposition determines what every worker works on, the orchestrator's prompt is the highest-leverage component in the system, and its role card deserves independent iteration and evaluation.

## Implementation example: three workers

\`\`\`python
# orchestrator_workers.py: an "orchestrator-workers" example for a course assistant
# Retriever + calculator + answerer cooperate on lookup, computation and answer (runs offline)
# In a real system each worker's run() is replaced by a model call with its own system prompt,
# and the orchestrator's plan() is replaced by a model decomposition call.

CLASS_AVG = 86.0                     # chapter 3 class average (teaching statistic)
DISPLAY = {"xiaoming": "Ming", "xiaohong": "Hong"}   # display names in the learner records


class Retriever:
    """Retriever: one job — lookup only, never compute. Grades come from the long-term profile (dict here)"""

    name = "retriever"

    def __init__(self):
        self.grades = {              # {learner: three chapter 3 exercise scores}
            "xiaoming": [85, 90, 78],
            "xiaohong": [92, 88, 95],
        }

    def run(self, payload):
        learner = payload["learner_id"]
        scores = self.grades.get(learner)
        if scores is None:
            return {"ok": False, "error": "no such learner on file: %s" % learner}
        return {"ok": True, "scores": scores, "learner_id": learner}

class Calculator:
    """Calculator: one job — compute only, never look up"""

    name = "calculator"

    def run(self, payload):
        scores = payload["scores"]
        avg = sum(scores) / len(scores)
        gap = avg - CLASS_AVG
        return {"ok": True, "avg": round(avg, 1), "gap": round(gap, 1)}

class Answerer:
    """Answerer: one job — shape the language. In production this calls an LLM for a personalized comment"""

    name = "answerer"

    def run(self, payload):
        name = DISPLAY[payload["learner_id"]]
        avg, gap = payload["avg"], payload["gap"]
        trend = "above" if gap >= 0 else "below"
        return {"ok": True,
                "answer": ("%s: the average over the three chapter 3 exercises is %s, "
                           "%s the class average (%s)." % (name, avg, trend, CLASS_AVG))}

def require(result, keys):
    """Schema check: raise at once when ok=False or a field is missing, so failures surface at the source"""
    if not result.get("ok"):
        raise RuntimeError("worker failed: %s" % result.get("error", "unknown reason"))
    missing = [k for k in keys if k not in result]
    if missing:
        raise RuntimeError("worker returned missing fields: %s" % missing)
    return result

class Orchestrator:
    """Orchestrator: split the task -> dispatch in order -> validate the schema -> aggregate and deliver"""

    REQUIRED = {"retriever": ("scores",),
                "calculator": ("avg", "gap"),
                "answerer": ("answer",)}

    def __init__(self):
        self.workers = {"retriever": Retriever(),
                        "calculator": Calculator(),
                        "answerer": Answerer()}

    def plan(self, question):
        # In production this is one model call by the orchestrator, which decides on the spot
        # how many subtasks to create and who receives them; the example fixes three steps
        # so that it runs offline and the trace can be read line by line.
        learner = "xiaoming" if "my" in question else "xiaohong"
        return [("retriever", {"learner_id": learner}),
                ("calculator", {}),
                ("answerer", {})]

    def run(self, question):
        print("== learner asks ==\\n%s\\n" % question)
        carried = {}
        for name, payload in self.plan(question):
            payload.update(carried)          # upstream results become this step's input
            print("-- orchestrator dispatches to [%s] --" % name)
            out = require(self.workers[name].run(payload), self.REQUIRED[name])
            carried.update(out)              # collect this step's result for the next one
            print("   returned: %s\\n" % out)
        print("== orchestrator aggregates and delivers ==")
        return carried["answer"]

if __name__ == "__main__":
    team = Orchestrator()
    answer = team.run("Teacher, please report my three chapter 3 exercise scores and how they compare with the class.")
    print(answer)

    print("\\n--- failure demo: unknown learner, the failure surfaces at the source without cascading ---")
    try:
        require(Retriever().run({"learner_id": "nobody"}), ("scores",))
    except RuntimeError as err:
        print("caught a source failure: %s" % err)
\`\`\`

In the example, \`plan()\` stands in for the orchestrator's intelligence, with rules replacing a model call; \`require()\` sits at the boundary where each result is consumed, checking \`ok\` and required fields and raising at the source; \`carried\` is the channel through which upstream results enter downstream inputs, so the serial chain passes context through that dictionary and workers never invoke each other. The error demonstration at the end queries a nonexistent learner: the retriever returns \`ok=false\`, \`require()\` raises immediately and prints the error, and the missing record never propagates as an average of \`None\`. Replacing the rules with real models requires rewriting only the bodies of each worker's \`run()\` and the orchestrator's \`plan()\`; the collaboration skeleton stays unchanged.

## Failure modes and boundaries

| Symptom | Cause | Handling |
|---|---|---|
| The team executes correctly but the final answer is wrong | The orchestrator splits incorrectly, for example looking up Xiaoming for a question about Xiaohong | Make the orchestrator's role card confirm subject and intent; keep a human spot check at key points |
| A worker returns a missing field | The worker did not follow the schema | Use the field name reported by \`require()\` to revise that worker's prompt or code |
| The calculator looks up records and introduces errors | A worker exceeds its responsibility | Single-responsibility review; remove retrieval tools from the calculator |
| Latency rises noticeably on short questions | The orchestrator plus multiple workers produce several serial model calls | Route short questions to a single agent; split only long tasks |
| The orchestrator becomes the sole bottleneck | Every decision passes through it serially, at high cost | Downgrade fixed shapes to a pipeline; use a stronger model for the orchestrator and cheaper models for workers |
| A worker never returns | No timeout mechanism | Add a timeout and retry cap to every dispatch |

The most common failure is a wrong split: the student asks about Xiaohong, the orchestrator looks up Xiaoming, and all three workers execute correctly while the answer is still wrong. The remedy is a subject-and-intent check in the orchestrator's role card plus human spot checks at key points. A second failure is a worker exceeding its role, such as the calculator querying records and introducing errors; a single-responsibility review removes that class structurally, because the calculator should never hold retrieval tools. A third is the orchestrator bottleneck: every decision passes through it serially, and an orchestrator plus three workers produces at least four model calls, which adds noticeable latency to short exchanges; such tasks should be handled by a single agent. Two further engineering issues are missing timeouts and unfixed result fields: the first calls for a timeout and retry cap on each dispatch, and the second calls for revising the worker based on the field name reported by \`require()\`.

The pattern suits skill-combination tasks in which retrieval, computation and text organization have clear boundaries and non-overlapping tools. Tasks that require repeated adversarial exchange of views, and batch tasks whose input shape is completely fixed, already have more suitable structures in debate and pipelines respectively.

## Key points

- The orchestrator decides subtask count and recipients at runtime; workers execute a single responsibility and return structured results.
- Tree-shaped communication yields clarity, controllability and observability, with all lateral information passing through the orchestrator.
- Design principles are single responsibility per worker, explicit result schemas and orchestrator-owned next-step decisions.
- Common failures are wrong splits, workers exceeding their role, an orchestrator bottleneck, and missing timeouts or schemas.
- Pattern selection depends on input shape: fixed shapes favor pipelines, while open shapes use the orchestrator.
`;export{e as default};
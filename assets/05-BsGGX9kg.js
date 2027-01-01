var e=`---
title: Failure handling and self-correction in agent loops
date: 2026-09-03
category: ai-basics
summary: Classifies execution failures as retryable, approach-changing, or terminal, and examines reflection buffers, loop guardrails, and their limits.
tags: [ai-agent, planning-reasoning, self-correction]
keywords: [failure triage, exponential backoff, Reflexion, self-correction, loop guardrails]
draft: false
---

Multi-step agent failures rarely appear as process crashes. When a tool returns an error, a search yields nothing, a plan goes stale, or arguments are invalid, the loop can continue and feed the bad result into later steps. The final answer may be fluent and still be wrong. Such failures are harder to detect than explicit errors because the output looks coherent and gives the user little basis for judging reliability.

Failure handling assigns every failure a class, a response path, and a stopping condition so that it leaves a clear trace in the control flow. The discussion below covers failure classification, retry policy, Reflexion, loop guardrails, and a runnable implementation.

## Failure classes and triage placement

Self-correction is the ability of an agent to adjust later behaviour using execution feedback. It differs from retrying in whether the action changes: retry executes the same action again, while self-correction switches actions or decides to stop. Failures usually appear first as an error in an observation. \`Action: read_scores['data/scores.jso']\` yields \`Observation: failed: file not found\`. Failure handling is the triage inserted between that observation and the next decision.

Triage asks three questions: would the operation succeed at another time, is the action itself wrong, and is the goal still reachable? They define three classes:

| Class | Question | Teaching-assistant example | Response |
|---|---|---|---|
| Retryable | Would it work later (transient)? | 429 rate limit, read timeout, network blip, 5xx | Exponential backoff retry, with a cap |
| Needs a different approach | Is the action itself wrong (method or arguments)? | Wrong tool, Chinese argument, misspelled path, stale plan | Switch tool, fix the argument, replan; do not retry the same action |
| Give up | Is the goal still reachable? | Resource missing, no permission, contradictory requirement, budget exceeded | Stop and report: partial results, reason, alternative |

The order is a waterfall: retry is cheapest to check, then whether the approach must change, and only then whether to give up. The reference implementation has a branch for each class.

The success rate of a multi-step agent is the product of its per-step success rates. A five-step task at 90% per step succeeds about 59% of the time (0.9⁵); a ten-step task falls to roughly 35%. More steps make at least one failure increasingly likely. Planning lengthens the task chain, which makes failure handling part of the planning infrastructure.

A loop without failure handling exhibits three problems: the same request is resent indefinitely, consuming budget and worsening rate limits; a failed action is ignored and its output enters later steps; or the process exits and leaves a partial result. In the teaching-assistant scenario, a student asks why an exported grade sheet is two rows short, and the agent reads the wrong file, applies the wrong formula, and returns a fluent conclusion. That answer is more dangerous than a refusal because the user has no reason to doubt it.

Failure triage is a cross-cutting layer. It does not change how Thoughts are generated; it takes over the failure branch of the observation. When the inner loop cannot handle a missing resource, the failure propagates outward and the planning loop decides whether to change the plan or stop. This connects to the chapter 04 rule that a failed step returns its reason to the planner for revision. Tool output and failure messages are external data, so triage should treat a failed observation as data rather than as an instruction.

\`\`\`
Outer loop: planning loop (P&E)
  a step fails -> failure reason returns to the planner -> revise the plan or stop
Inner loop: action loop (ReAct)
  Thought -> Action -> Observation
         └─ failure triage (cross-cutting layer)
              retryable -> back off, retry the same action
              different approach -> new Thought / report upward for replanning
              give up -> trip the breaker, stop the loop, report partial results
\`\`\`

## Retry policy

Retrying assumes the error is temporary. A 429 indicates a rate-limit window that may clear after a wait; a 400 indicates an invalid request, so repeating it cannot change the outcome and only increases cost. Their paths differ:

| Error characteristic | Example | Retry | Policy |
|---|---|---|---|
| Transient: succeeds at another time | 429 rate limit, 5xx, connection timeout | Yes | Exponential backoff with jitter, capped at 2 to 5 attempts, honour Retry-After |
| Permanent: fails at any time | 400 bad argument, 401 authentication failure, missing file | No | Use the switch-approach or give-up branch |

Backoff grows the interval exponentially, for example 0.2 s, 0.4 s, and 0.8 s; jitter adds randomness so that many requests do not retry at the same time. Retry count and total elapsed time need caps, because unbounded retries turn a transient error into sustained load. Before retrying a write, the system should confirm whether the previous attempt succeeded; otherwise a grading submission can be filed twice.

## Reflexion and the reflection buffer

Reflexion (Shinn et al., NeurIPS 2023) does not update model weights. It has the agent rewrite a failure as a verbal reflection, store it in an episodic memory buffer, and inject it into context at the start of the next attempt. The paper calls this use of language as a reinforcement signal verbal reinforcement learning.

The structure has three parts: an actor that generates trajectories and acts, an evaluator that scores a trajectory or judges success, and a self-reflection step that converts failure into guidance for the next attempt. The failure is processed into a reusable lesson rather than discarded.

The paper reports 91% pass@1 on HumanEval, above the 80% GPT-4 comparison reported in the paper, with substantial gains over baselines on sequential decision tasks such as ALFWorld. In engineering terms, one option is to extend the chapter 04 failure hand-back with the failing step and reason, prompting the planner to revise. A stronger option stores the lesson in a reflection buffer for reuse across runs. The memory list in the reference implementation is the minimal form of that buffer; a production system can splice it into the next system message. Reflections can themselves be hallucinated, so an evaluator should verify them before injection and each task should limit the number of reflection rounds.

## Loop guardrails and reference implementation

Even complete triage leaves cases that the loop cannot resolve: repeated actions, a stale plan, or an uncontrolled budget. Three guardrails at the top of the loop cover them:

| Guardrail | Prevents | Implementation | Cost |
|---|---|---|---|
| Maximum steps | Endless circling | Count iterations, trip the breaker when exceeded | May interrupt legitimately long tasks; set the cap per task type |
| Duplicate-action detection | Repeating the same failing action | Consecutive-failure count, action hash | Can flag similar actions; count only consecutive failures and reset on success |
| Cost ceiling | Runaway budget | Accumulate tokens, money, and wall time; trip when exceeded | Needs a cost baseline |

When a guardrail trips, the agent should give up gracefully: emit partial results, the failure reason, and an alternative, and write them to the log. Those logs become input for evaluation and observability.

\`\`\`python
"""self_correct_demo.py — failure triage and loop guardrails (plain Python 3, no dependencies)."""
import time

class ToolError(Exception):
    """A tool failure with a kind: transient / invalid (bad argument) / missing (resource)."""
    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = kind

env = {"flaky_left": 2}   # first two calls simulate a transient error (429 / network blip)

def read_scores(path):
    if path != "data/scores.json":
        raise ToolError("missing", "file not found: %s; check the path or use search_course" % path)
    if env["flaky_left"] > 0:
        env["flaky_left"] -= 1
        raise ToolError("transient", "429 rate limited: read timed out, retry later")
    return "Zhang:58,62;Li:91,88"

def calc(expr):
    if not set(expr) <= set("0123456789.+-*/() "):   # any non-ASCII token is an invalid argument
        raise ToolError("invalid", "invalid argument: expression contains illegal characters: %s" % expr)
    return str(eval(expr))   # demo only; use a whitelist parser in production

TOOLS = {"read_scores": read_scores, "calc": calc}

def call_with_retry(action, max_retries=2):
    """Case 1, retryable: back off only on transient errors; everything else goes up to triage."""
    name, arg = action.split("(", 1)
    arg = arg.rstrip(")").strip("'\\"")
    for attempt in range(max_retries + 1):
        try:
            return TOOLS[name](arg)
        except ToolError as err:
            if err.kind != "transient" or attempt == max_retries:
                raise
            delay = 0.2 * (2 ** attempt)   # backoff: 0.2s -> 0.4s -> 0.8s
            print("    [retry] transient error, sleeping %.1fs before retry (%d/%d)" % (delay, attempt + 1, max_retries))
            time.sleep(delay)

def run(trajectory, max_steps=8, max_calls=10, max_tokens=2000):
    """Try actions in order; the three ifs at the top of the loop are the guardrails."""
    steps = calls = tokens = 0
    failed_streak = {}   # duplicate detection: action -> consecutive failures
    memory = []          # reflection buffer: lessons written back for the next run
    print("== task: read grades and compute the average ==")
    for action in trajectory:
        steps += 1
        calls += 1
        tokens += 120    # simulated token cost per model decision
        if steps > max_steps:                        # guardrail 1: max steps
            print("[give up] exceeded max steps %d, stopping and reporting" % max_steps)
            return "give_up"
        if calls > max_calls or tokens > max_tokens: # guardrail 3: cost ceiling
            print("[give up] exceeded call or token budget, stopping and reporting")
            return "give_up"
        if failed_streak.get(action, 0) >= 2:        # guardrail 2: third consecutive failure stops
            print("[give up] action %s keeps failing, the method is invalid, stopping" % action)
            return "give_up"
        print("step %d: %s" % (steps, action))
        try:
            obs = call_with_retry(action)
        except ToolError as err:
            failed_streak[action] = failed_streak.get(action, 0) + 1
            if err.kind == "invalid":   # case 2, different approach: no retry, record the lesson
                note = "lesson: calc only accepts ASCII expressions; rewrite the argument instead of retrying"
                memory.append(note)
                print("    [switch] %s" % note)
                continue
            print("    [give up] %s" % err)  # case 3, hopeless: resource missing, stop after redundant retries
            return "give_up"
        failed_streak.clear()            # reset on success: only consecutive failures count
        tokens += len(obs)
        print("    Observation: %s" % obs)
    print("== done == reflection buffer: %s" % (memory or ["none"]))
    return "done"

if __name__ == "__main__":
    run(["read_scores('data/scores.json')", "calc('average')", "calc('(58+62)/2')"])  # scenario 1: retry -> switch -> success
    print("\\n-- scenario 2: missing resource -> give up, no redundant retries --")
    run(["read_scores('data/others.json')"])
    print("\\n-- scenario 3: same invalid action repeated -> duplicate guardrail stops it --")
    run(["calc('average')", "calc('average')", "calc('average')"])
\`\`\`

Three entry points explain the code. call_with_retry retries only transient errors with exponential backoff and re-raises invalid and missing, matching the triage-aware retry policy. In run's exception branch, invalid writes the lesson to the reflection buffer and continues, while missing gives up immediately. The three conditions at the top of the loop check the maximum step count, the call and token budget, and the consecutive failure count for the same action. Scenario 3 shows the duplicate-action guardrail stopping an invalid action.

Changing \`env["flaky_left"]\` to 5 exhausts the retries and propagates the error. At that point the question is no longer how to retry but whether this layer should own that class of failure.

## Limits and troubleshooting

| Symptom | Cause | Response |
|---|---|---|
| Retries turn a transient error into a prolonged outage | No backoff or cap, and retries worsen the rate limit | Backoff, jitter, attempt and time caps; honour Retry-After |
| Reflection drives the agent into repeated bad corrections | Reflections can be hallucinated and misclassify a successful trajectory as failed | Verify with an evaluator before injection; limit reflection rounds per task |
| Duplicate guardrail interrupts normal work | Different but similar actions are treated as duplicates | Count consecutive failures of the same action only; reset on success |
| Triage cannot handle a missing resource | The inner loop lacks cross-step information | Report the failure to the outer planning loop to revise or stop |
| The cost ceiling has no basis | No cost baseline | Use evaluation data to set a mean and a multiplier |

## Key points

- Failure handling classifies failures as retryable, approach-changing, or terminal, in order of increasing cost.
- Overall success in multi-step tasks falls with step count, so failure handling is part of planning infrastructure.
- Retry applies only to transient errors and needs exponential backoff, jitter, attempt and time caps, and idempotency for writes.
- Reflexion rewrites failures as verbal reflections stored in an episodic memory buffer and injected across attempts.
- Maximum steps, duplicate-action detection, and a cost ceiling form the guardrails; a triggered guardrail should emit partial results and a reason.
`;export{e as default};
var e=`---
title: "Pipelines and debate: two collaboration patterns with fixed topology"
date: 2026-09-03
category: ai-basics
summary: Pipelines weld tasks into fixed stages; debate pits independent positions in fixed rounds before a judge converges. Both trade runtime adaptivity for control or answer quality.
tags: [ai-agent, multi-agent]
keywords: [pipeline, multi-agent debate, stage gate, judge, sycophancy]
draft: false
---

Many tasks have a stage order that can be fixed at coding time, such as generate, critique, rewrite, or retrieve, compute, answer. Re-planning the same decomposition every round produces a stable split but repeats the decision cost. A pipeline freezes stage order, stage count and responsibilities into code and relays work in sequence at runtime without replanning.

Other tasks contain genuine disagreement, such as whether a student should retake a chapter or which of two designs is better. A single agent generates one position and lacks adversarial checking. Debate gives a question to several agents with different positions; each argues from different material and reads the others' statements, and after a fixed number of rounds a judge or a vote converges.

The sections below define the topology and operation of both patterns, describe the pipeline's stage gates and round limits, discuss independent positions and convergence in debate, provide implementation examples, and compare selection conditions and principal risks.

## Fixed-topology collaboration patterns

A pipeline divides a task into stages in a fixed order, A → B → C, where the output of one stage becomes the input of the next. Stage count, order and responsibilities are settled at coding time, and nothing is re-decided at runtime. Each stage's prompt, tools and output format can be designed and evaluated independently, so a weak stage can be modified alone.

A debate sets several agents with different positions around one question. Each agent argues from different material and reads the others' statements; after several rounds a judge or a voting mechanism produces the final answer. Debaters may differ in role card, source material and model, and the statement record forms a complete argumentative trace.

The difference between both patterns and the orchestrator lies in when the topology is fixed. An orchestrator decides the decomposition, unit count and order at runtime from the input; a pipeline fixes a linear topology at coding time; a debate fixes participants and rounds before the task starts, and only the content of each round's argument varies during execution. The pipeline is unidirectional, the debate is turn-based.

\`\`\`text
pipeline (relay)                        debate (collision)
┌──────────┐  ┌──────────┐  ┌──────────┐      ┌──────────────┐  stance A: retake
│ generate │→ │ critique │→ │ rewrite  │      │   stance A   │→ present arguments
└──────────┘  └──────────┘  └──────────┘      └──────────────┘
 output is input, stages fixed                   ↕ read and rebut
 errors travel along the chain                ┌──────────────┐  stance B: encourage
                                              │   stance B   │→ present arguments
                                              └──────────────┘
                                                       ↓
                                              judge (or vote) converges
\`\`\`

Two course-assistant scenarios correspond to these structures. The lecture-notes pipeline uses three stages: generate, critique and rewrite. When a student asks whether to retake chapter 3, the retake and encouragement sides present arguments from the score data, and a judge gives a verdict after a fixed number of rounds.

## Pipelines: stages, gates and round limits

Pipelines gain by reducing runtime decisions and enabling stage-by-stage optimization. Re-planning a fixed-shape task pays the latency and cost of model calls repeatedly; once stages are frozen, runtime decision cost approaches zero. Stage boundaries should follow worker single responsibility: each stage's duty fits in one sentence, and its input and output formats are explicit. In the lecture-notes pipeline, the critic lists issues and never edits the draft; the rewriter applies the issue list and introduces no new claims. Clear role boundaries make the trace auditable stage by stage.

Stages need gates: a stage's output passes schema and format validation first, and a missing field or malformed output raises immediately, blocking corrupted data from entering downstream steps. The principal risk of a pipeline is cascading error: a deviation created in stage one may surface only at stage three, so debugging requires tracing the whole chain. Gates confine faults to stage boundaries, and printing intermediate artifacts stage by stage narrows the search.

Critique and rewrite can run as a loop, but the loop needs a round cap, for example no more than 3 rounds. An uncapped self-correction loop keeps calling models even when nothing improves, so its cost has no bound. A round cap and a budget cap jointly constrain the structure.

| Limitation of a one-shot single agent | Pipeline response | Debate response |
|---|---|---|
| Long tasks generate uneven quality and stack errors from start to end | Each stage focuses on one step, with checks between stages | Multiple perspectives review each other and converge on a more robust answer |
| Only one position or one solution is visible | Different stage responsibilities create multiple perspectives | Positions collide explicitly and expose each side's blind spots |
| Fixed-shape tasks still require replanning | Stages are fixed, so runtime planning cost disappears | Not applicable |
| Self-reflection provides weak challenge | An independent critic's prompt is more adversarial | The opponent acts as reviewer, and its position drives error hunting |

## Debate: independent positions, fixed rounds and convergence

The effectiveness of debate depends on genuine differences in position. Role cards, source material and, when cost permits, models should differ; multiple copies of the same model with the same prompt tend to produce similar arguments and rarely expose errors. Round count must also be fixed, and each turn should require citing or rebutting specific arguments from the other side, so agents read before responding.

Convergence has three options. A judge's verdict has the highest quality ceiling and the highest cost; majority voting is cheaper but a majority may share the same blind spot and be wrong together; consensus is cheapest and most likely to end in polite mutual agreement. When facts can be checked, the judge should have retrieval tools to verify cited data.

Du et al. (2023) provide quantitative evidence from a multi-agent debate experiment: on arithmetic, a single agent reached 67.0% accuracy, and three agents debating for two rounds reached 81.8%; biography-fact tasks also improved. The gain comes from independent reasoning correcting itself across copies, at the cost of multiple model calls and longer latency.

## Implementation example: pipeline and debate

\`\`\`python
# pipeline_debate.py: pipeline (generate -> critique -> rewrite) and debate (two stances -> judge)
# Each agent is a rule function standing in for a model call with its own system prompt;
# in production it is replaced by an LLM call, and the collaboration skeleton stays unchanged. Plain Python 3.

# ---------- Scenario 1: pipeline generate -> critique -> rewrite ----------

def generate(question):
    """Generator: produce a first draft. In production, an LLM call with a generator prompt."""
    return "An index makes queries faster because it provides a table of contents for the data."

def criticize(draft):
    """Critic: finds problems only, never rewrites, and returns a list of issues."""
    issues = []
    if "table of contents" in draft and "fewer blocks" not in draft:
        issues.append("the 'table of contents' analogy is incomplete: it does not explain why a contents page means fewer blocks read")
    if "any" in draft or "always" in draft:
        issues.append("absolute claim: inserts and updates must maintain the index, so write-heavy workloads get slower")
    return issues if issues else ["no obvious issues, ready to finalize"]

def rewrite(draft, issues):
    """Rewriter: applies the issue list only and introduces no new claims."""
    if any("fewer blocks" in issue for issue in issues):
        draft += " With a contents page, a query does not scan every block; it reads only a few index blocks."
    if any("absolute" in issue for issue in issues):
        draft += " But inserts and updates must maintain the index, so write-heavy workloads get slower."
    return draft

def run_pipeline(question):
    print("== pipeline: generate -> critique -> rewrite ==\\n")
    draft = generate(question)
    print("[generator] %s" % draft)
    issues = criticize(draft)
    print("[critic] issues: %s" % issues)
    final = rewrite(draft, issues)
    print("[rewriter] %s\\n" % final)
    return final

# ---------- Scenario 2: debate, retake side vs encouragement side, judge decides ----------

class Debater:
    """One side: role card = stance + arguments. In production speak() becomes an LLM call with
    that stance's system prompt, with the opponent's previous turn spliced into the context."""

    def __init__(self, name, arguments):
        self.name = name
        self.arguments = arguments

    def speak(self, round_no):
        print("[%s round %d] %s" % (self.name, round_no, " | ".join(self.arguments)))
        return self.arguments

def run_debate(debaters, rounds=1):
    """Turn-based debate: each debater speaks once per round (in production, after reading the opponent)."""
    print("== debate: opposing stances, reading and rebutting each other ==")
    transcript = []
    for r in range(1, rounds + 1):
        for d in debaters:
            transcript.extend(d.speak(r))
    return transcript

def judge(transcript):
    """Judge: in production an LLM with a judge prompt (retrieval tools for factual claims);
    simulated here by rules: when both sides' numbers are correct, take the middle path."""
    text = " ".join(transcript)
    if "declining" in text and "1.7 points" in text:
        return "no retake, but drill the weak chapter 3 topics and recheck in two weeks at 85 or above"
    return "no retake for those at or above the class average; otherwise retake"

if __name__ == "__main__":
    run_pipeline("database index query acceleration")

    strict = Debater("retake", ["third exercise 78, a declining trend (85 -> 90 -> 78)",
                                "chapter 3 underpins later chapters; a weak foundation keeps affecting later learning"])
    gentle = Debater("encourage", ["three-exercise average 84.3, only 1.7 points below the class average of 86",
                                   "retaking after one dip hurts motivation; targeted practice is sufficient"])
    transcript = run_debate([strict, gentle], rounds=1)
    print("\\n[judge] %s\\n" % judge(transcript))
\`\`\`

Scenario one shows the lecture-notes pipeline: the generator produces a draft, the critic lists issues, and the rewriter applies the issue list. Scenario two shows the retake dispute: the retake side argues from the declining trend in the third exercise, the encouragement side argues from the gap between the three-exercise average and the class average, and after one round the judge concludes "no retake, drill the weak topics, recheck in two weeks."

Two modifications expose the fragility of the design. Replacing the fallback return value in \`criticize()\` with an empty list lets the pipeline release a flawed draft because "nobody raised an issue" is treated as passing quality. Adding an agreement line to a \`Debater\` and running 3 rounds degrades the debate into mutual praise.

## Pattern selection and principal risks

| Pattern | Structure | Decision time | Strengths | Weaknesses | Cost |
|---|---|---|---|---|---|
| Orchestrator | Tree-shaped; central decomposition and dispatch | Per task at runtime | Flexible, controllable, observable | Orchestrator is expensive; a wrong split derails the team | Medium to high |
| Pipeline | Chain A → B → C | Fixed at coding time | Fast, stable, low-cost, optimizable by stage | Rigid; changing the flow means changing code | Low, N calls per task |
| Debate | Collision and verdict | Fixed rounds | High quality ceiling, exposes blind spots | Slow and expensive; may collapse into agreement | High, agents times rounds |

| Risk | Manifestation | Mechanism | Countermeasure |
|---|---|---|---|
| Mutual sycophancy | Round one holds opposing views; from round two, agreement responses appear | The paper observes that language-model agents were relatively "agreeable", perhaps from instruction tuning or RLHF | Answer independently before reading each other; prompt debaters to cite specific errors and hold their positions; anonymize or change models |
| Judge ceiling | When every debater is wrong, the judge picks the most complete wrong answer | Judge and debaters share a model family and training data, so blind spots overlap | Use a stronger judge model; give the judge retrieval tools; keep human review |
| Cost inflation | Quality does not improve while the bill grows several times | Cost is roughly agent count times rounds times tokens per round | Cap rounds at 3; compare ten or so samples with and without debate before shipping |

Mutual sycophancy is the first risk. Du et al. observe that language-model agents were relatively "agreeable", perhaps because of instruction tuning or reinforcement learning from human feedback. Without constraints, positions held in round one turn into agreement responses in round two. Countermeasures include independent answers before reading each other, prompts that require citing the opponent's specific error and preserving one's position, and anonymizing participants or changing models.

The second risk is the judge ceiling. When all debaters are wrong, the judge can only choose the most complete wrong answer; if judge and debaters come from the same model family and training data, their blind spots may coincide. Countermeasures include a stronger judge model, retrieval tools for verifying key facts, and human review of high-stakes conclusions.

Cost is the third risk. Quality failing to improve while cost grows several times is common, because cost approximates agent count × rounds × tokens per round. Rounds should stay within the cap, and before release ten or so samples should compare debate with no debate.

The patterns compose. Fixed-shape tasks use a pipeline, shapes that vary with input use an orchestrator, and answers whose quality depends on verifying positions use debate when facts can be checked. A pipeline's critique stage can contain a debate, and a debate's judge can run multi-step verification; when stages have no dependencies, several critique stages can run in parallel, bringing the collaboration structure closer to the orchestrator. Debate extends multi-perspective rational checking and does not replace quality assurance; tasks without checkable facts or clear positions, such as questions of expressive preference, yield only longer compromise statements.

## Key points

- Pipelines and debates fix topology before the task starts and execute a fixed structure at runtime; the orchestrator decides topology at runtime.
- Pipelines use stage gates and round limits to contain cascading errors and unbounded loops, and can be evaluated stage by stage.
- Debate exposes single-view blind spots through independent positions, fixed rounds and explicit convergence; Du et al. report arithmetic accuracy rising from 67.0% to 81.8%.
- The principal risks of debate are mutual sycophancy, the judge ceiling and cost inflation; countermeasures include independent first drafts, a stronger judge, retrieval verification and a round cap.
- Pattern selection follows input shape and task nature: fixed shapes use pipelines, open shapes use the orchestrator, and checkable disagreements use debate.
`;export{e as default};
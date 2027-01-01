var e=`---
title: Chain-of-thought prompting: mechanism, variants, and limits
date: 2026-09-03
category: ai-basics
summary: How chain-of-thought prompting improves multi-step reasoning through self-generated intermediate steps, and where its single-pass structure limits it.
tags: [ai-agent, planning-reasoning, chain-of-thought]
keywords: [chain-of-thought, zero-shot CoT, few-shot prompting, autoregressive generation, hallucination]
draft: false
---

A teaching assistant receives this question: "Zhang scored 88 on the midterm, Li 91, and Wang 73. What is the class average, and who needs the most support?" A direct answer might be "84 on average; Wang needs the most support." The number may be correct, but the response shows neither the sum, the division, nor the comparison, so the reasoning cannot be checked. Appending "think step by step" produces: first, sum 88 + 91 + 73 = 252; second, divide 252 ÷ 3 = 84; third, compare, 73 is lowest, corresponding to Wang. The final answer is the same; the difference is that the intermediate steps now appear in the output.

This prompting technique, which asks a model to emit intermediate reasoning steps before its final answer, is chain-of-thought (CoT). It occupies the most basic position in the capability sequence: it calls no tools, all reasoning occurs within a single generation, and the planning it performs stays entirely inside the model. The Thought in ReAct, covered later in this module, has its prototype in CoT's intermediate steps. This section covers the mechanism of CoT, zero-shot and few-shot forms, its structural limits, and why ReAct is needed to add external action.

## The definition and role of chain-of-thought

CoT is a prompting technique that asks a model to produce a series of intermediate reasoning steps before the final answer, so the derivation is written into the response. Its essential difference from direct answering is whether the reasoning is visible. Visibility brings two immediate benefits: a person can identify the step where an error occurred, and the model gains intermediate conclusions it can cite in later steps.

| Form | Model output | Checkability |
|---|---|---|
| Direct answer | "84 on average; Wang needs the most support." | the derivation is invisible, so errors cannot be located |
| CoT answer | Step 1, sum: 88 + 91 + 73 = 252; step 2, average: 252 ÷ 3 = 84; step 3, compare: 73 is lowest, so Wang. Final answer: average 84, Wang needs the most support. | every step can be checked, and an error can be traced to a specific step |

CoT relates to planning as a finer grain of the same idea. Article 01 decomposes a goal into subgoals and steps; within one step, expanding a judgment into intermediate reasoning applies that idea at a smaller scale. CoT calls no tools and produces no observations, so it cannot obtain information outside the current context. It is the most basic entry in the sequence because it changes only the prompt, not the call structure.

For a single step inside an agent, such as locating an error in a SQL statement or comparing two answers against a rubric, CoT can improve the accuracy of one generation without changing the loop. Some model APIs expose thinking or reasoning switches whose internal behavior is related to CoT. For the user, the relevant decision is whether the reasoning process should be visible to users and logs: visible reasoning supports auditing but lengthens the answer; hidden reasoning saves tokens but makes errors harder to locate.

## Why the chain improves accuracy

The first mechanism is a shorter reasoning distance per step. A model jumping straight from question to conclusion can lose precision over a long distance; when the process is split into steps, each step only has to combine the previous conclusion with local information, which shortens that distance substantially. The second mechanism comes from autoregressive generation: the model generates token by token, and every generated token enters the context and shapes the next prediction. Once the intermediate conclusion of step k is written down, it becomes citable context for step k+1. Without that written record, later steps have no such object and must rely on implicit representations, making errors such as a lost carry more likely.

The third mechanism is checkability. With intermediate steps visible, a person can say "the addition in step 2 is wrong" instead of facing an opaque answer. That property also underlies step-level evaluation and the counting of invalid steps.

Empirically, Wei et al. (2022) used few-shot demonstrations with reasoning chains on arithmetic, commonsense, and symbolic reasoning tasks and found substantial gains for sufficiently large models; on the GSM8K math benchmark, a 540B-parameter model with eight CoT exemplars reached state-of-the-art accuracy at the time. Kojima et al. (2022) further showed that a large InstructGPT model prompted to think step by step substantially exceeded zero-shot direct answering, raising accuracy from 17.7% to 78.7% on MultiArith and from 10.4% to 40.7% on GSM8K. These results indicate that the prompt makes implicit multi-step reasoning explicit while the model parameters remain unchanged. They also indicate a dependence on scale: on small models CoT may yield no improvement and can even reduce accuracy by adding unnecessary steps.

## Prompting variants: zero-shot and few-shot

The most direct form is zero-shot chain-of-thought (zero-shot CoT): appending the prompt "think step by step" to a question prompts the model to write reasoning steps before the answer. The method requires no examples and little preparation, which suits quick experiments and ad hoc tasks. Its instability appears in three ways: the model may claim to think while emitting a single conclusion, the step format is unconstrained and hard to parse programmatically, and on problems that are too difficult the chain may be complete while the answer is still wrong.

Few-shot CoT places one to three demonstrations of "question + full reasoning chain + final answer" in the prompt, so the model imitates the reasoning depth and output format of the demonstrations. Demonstrations provide more specific structural constraints than abstract instructions, which makes format and step length more stable. The cost is tokens and manual curation, and if a demonstration contains an error the model may copy that too.

\`\`\`
Q: A quiz for 5 students scored 60, 70, 80, 90, 100. What is the average?
A: Step 1, sum: 60 + 70 + 80 + 90 + 100 = 400;
step 2, average: 400 / 5 = 80.
Final answer: 80 points.
\`\`\`

| Style | Setup cost | Stability | Output shape | Fits |
|---|---|---|---|---|
| Direct answer | none | poor on multi-step tasks | free-form | single-step questions |
| zero-shot CoT | none | medium, sometimes skips steps | semi-free | quick trials, ad hoc tasks |
| few-shot CoT | medium | good | constrained by examples | fixed production tasks |

In an implementation, the three styles can be compared on the same question set: direct answering as the baseline, zero-shot appending a step-by-step instruction after the question, and few-shot placing a demonstration with a reasoning chain before the question. The script below runs each style once on the same three multi-step questions:

\`\`\`python
"""cot_demo.py — TA comparison: direct / zero-shot CoT / few-shot CoT."""
from openai import OpenAI

client = OpenAI()            # reads OPENAI_API_KEY; add base_url for a self-hosted endpoint
MODEL = "gpt-4o-mini"        # replace with the deployed model name

QUESTIONS = [
    "Midterm: Zhang 88, Li 91, Wang 73. What is the class average, and who needs the most help?",
    "Compute (3 + 5) * (10 - 4) / 2 and explain the order of operations.",
    "Sort by score, highest first: Li 91, Wang 73, Zhang 88, Zhao 95.",
]

def build_prompt(style, question):
    """Assemble the user message for each of the three styles."""
    if style == "direct":
        return "Act as a teaching assistant and answer directly:\\n" + question
    if style == "zero_shot":
        return ("Act as a teaching assistant. Think step by step before answering: "
                "write the reasoning steps first, then the final answer.\\n" + question)
    example = ("Q: A quiz for 5 students scored 60, 70, 80, 90, 100. What is the average?\\n"
               "A: Step 1, sum: 60 + 70 + 80 + 90 + 100 = 400; "
               "step 2, average: 400 / 5 = 80.\\nFinal answer: 80 points.\\n")
    return ("Act as a teaching assistant and follow the reasoning format in the example:\\n"
            + example + "Q: " + question + "\\nA:")

def ask(prompt):
    """One OpenAI-compatible call, returning the reply text."""
    reply = client.chat.completions.create(
        model=MODEL, messages=[{"role": "user", "content": prompt}],
        temperature=0)          # low temperature for reproducibility; drop it if unsupported
    return (reply.choices[0].message.content or "").strip()

def main():
    styles = ["direct", "zero_shot", "few_shot"]
    for style in styles:
        for idx, question in enumerate(QUESTIONS, 1):
            answer = ask(build_prompt(style, question))
            print("== [%s] question %d ==\\n%s\\n" % (style, idx, answer))

if __name__ == "__main__":
    main()
\`\`\`

The result to examine is not which style wins every item but the relationship between intermediate steps and final correctness: when direct answering fails, did CoT correct course at step 1, while reading the numbers, or only at step 2, during the arithmetic? Once the steps are written out, the location of an error can be identified from the output. Replacing \`QUESTIONS\` with questions from an actual course gives a starting point for single-step reasoning quality checks.

## Structural limits and the path forward

The first limit of CoT is structural: all reasoning happens inside one model call, so no external information can be obtained. For a question such as "query the database for the student with the most absences this term and analyze the result," the model has no database; the chain may be complete yet still lack a data source.

The second limit is hallucination along the chain. Intermediate steps can be systematically wrong: the model may produce an invented average, with every step formally self-consistent, which makes the chain look more trustworthy than a direct answer. Visibility helps localize errors but does not prevent them; a chain that looks reasonable is often harder to detect than an obvious guess.

The third limit is the absence of a feedback loop. A single generation cannot go back and revise; the longer the chain, the more error accumulates and the more tokens are spent. CoT can improve the quality of reasoning within one step, but it cannot supply an external observation.

The path forward is to interleave reasoning with action: Thought → Action → Observation. When reasoning reaches a step that lacks data, it calls a tool and receives an Observation, which then becomes the input to the next reasoning step. ReAct, introduced by Yao et al. (2022), has exactly this structure; CoT is equivalent to the version that keeps only the Thought part. The next article discusses observation injection, termination conditions, and action encodings.

## Key points

- CoT requires the model to emit intermediate reasoning before the final answer, making the derivation checkable.
- Its mechanisms include a shorter reasoning distance, self-generated context from autoregressive generation, and step-level checkability; gains depend on model scale.
- Zero-shot CoT costs little but has unstable formats; few-shot CoT constrains format and step length through examples at the cost of tokens and maintenance.
- All CoT reasoning occurs within one call, so it cannot obtain external observations and may produce self-consistent hallucinated chains.
- Adding tool calls and observation feedback yields the interleaved reasoning-and-action loop of ReAct.
`;export{e as default};
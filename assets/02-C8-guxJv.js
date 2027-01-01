var e=`---
title: Constraints and control flow in Guidance: grammars, candidate sets, and offline debugging
date: 2026-09-04
category: ai-basics
summary: Regex and CFG constraints, select(), conditionals and loops, tool use and offline grammar debugging with a Mock model all serve execution-level control of generation.
tags: [ai-tooling, prompt-management, guidance]
keywords: [constrained generation, context-free grammar, control flow, tool use, offline grammar debugging]
draft: false
---

The output errors that genuinely affect delivery are malformed structures rather than wrong judgments: a number written in words, an enum misspelled by one letter, a JSON object missing a brace. Repeating the format requirement in a prompt does little to remove them, because natural-language instructions are requests. Guidance's capability list covers regex constraints, CFG constraints, \`select()\`, conditionals and loops, tool use and offline grammar debugging with a Mock model. All of these serve one goal: moving what is allowed out of the wording and into the execution layer.

## Constraint mechanisms: regex and context-free grammars

The README names two constraint families: regex constraints and context-free grammar (CFG) constraints. Regex handles local fragments with a fixed shape, such as numbers, enum values or a fixed structural segment, which can be restricted to one form. CFG handles nested structures, where complex output is guaranteed by grammar rules instead of the model's memory of the description.

At decoding time the constraint appears as a mask over the candidate tokens at each step. Let $p(x_t\\mid x_{<t})$ be the model's original distribution at step $t$ and $m_t$ a mask of tokens legal under the current grammar state. The distribution used for sampling becomes:

$$
p'(x_t\\mid x_{<t})=\\frac{p(x_t\\mid x_{<t})\\,m_t(x_t)}{\\sum_{v}p(v\\mid x_{<t})\\,m_t(v)}
$$

The effect is that output no longer depends on how well the model understood the instruction: comprehension is probabilistic, a grammar check is deterministic. The README nevertheless attaches a precondition to CFG constraints, namely full backend support for the constraint mechanism.

## Finite candidate sets and select()

The README's \`select(["A", "B", "C", "D"])\` example is the canonical case. When the answer space is known, free generation enlarges the error space unnecessarily: the target is one of four letters while the model faces the whole vocabulary, so an instruction to answer only A, B, C or D remains a hope. \`select()\` masks everything outside the candidate set and turns the hope into a hard constraint.

Classification, routing and tool selection benefit most directly. In these tasks the candidate set is usually defined by the system and the cost of error concentrates in the format layer, which constrained generation removes. One qualification matters: \`select()\` guarantees only that the output belongs to the candidate set. It does not guarantee that the chosen option is semantically correct, so option design remains the main source of task quality.

## Control flow and tool use

A distinguishing trait of Guidance is that conditionals, loops and generation interleave. Multi-step interaction does not have to be decomposed into loosely coupled scripts; control logic and prompt share an execution flow, which keeps complex question answering, agent subroutines and multi-turn generation in one unit. The README's description of interleaving control and generation lists conditionals, loops and tool use as one mechanism.

Tool use extends the same idea. External tools can be brought into the generation flow and their calls kept inside the same control logic, so prompt, tool and branching form a single program rather than three modules that pass files around. The cost lies on the engineering side: constraints must be designed, program structure must be maintained, and someone has to translate requirements into regex and grammar. Tool integration also adds interface and error-handling work that the framework does not remove.

## Offline debugging with a Mock model

The README documents a capability that lowers the cost of iteration. Candidate strings can be validated directly against a grammar, and a \`Mock\` model can run the complete constraint flow locally without calling a real model.

This matters in heavily constrained settings. Many failures occur at the grammar design stage: when the rules are wrong, no number of model calls fixes them, and the calls only generate cost. A Mock model moves the iteration loop from the online environment to the local machine, so grammars and flows can be verified before a real model is connected. The README provides the pattern of checking a candidate with \`grammar.match(...)\` and then running the same grammar against a mock model.

## Execution-layer details and deployment order

The current README describes an execution-layer optimisation through token fast-forwarding: when the grammar already determines several upcoming tokens, they are inserted directly rather than generated by the model, which reduces forward computations. Token healing, documented in earlier versions, addressed boundary and tokenisation artefacts of the same family. Both capabilities indicate that the project cares not only whether constraints can be applied, but also how efficiently they execute and what they cost in deployment.

A typical order of deployment is as follows. Put regex or \`select()\` on critical outputs first, since the cost is lowest. Upgrade complex structures to a grammar next. Then wire in tool calls and control flow. Leave execution-layer optimisations such as token fast-forwarding for last. Each step only becomes worth its cost once a cheaper option has proven unable to hold the boundary.

| Capability | Question it answers |
|---|---|
| Regex / CFG | how output boundaries become hard constraints |
| \`select()\` | how a finite candidate set is chosen reliably |
| Conditionals / Loops | how multi-step logic merges with generation |
| Tool Use | how external capability joins the same program |
| Mock / grammar debug | how constrained flows are debugged cheaply |
| Token fast-forwarding / token healing | how constrained execution stays stable and fast |

Reliable systems need hard constraints and control flow because a longer prompt still relies on the model's compliance. Hard constraints and control flow move the rule into the execution layer, which is where format drift, out-of-bounds output and runaway flows actually become less probable.
`;export{e as default};
var e=`---
title: Guidance as a generation control layer: constrained generation and execution-level constraints
date: 2026-09-04
category: ai-basics
summary: Guidance treats prompts, control flow and constrained generation as one program; this note defines its positioning, boundaries and the cases where it fits.
tags: [ai-tooling, prompt-management, guidance]
keywords: [constrained generation, context-free grammar, control flow, tool use, generation control layer]
draft: false
---

The Guidance README opens by defining the project as an efficient programming paradigm for steering language models, then explains that it supports constraining generation with regular expressions and context-free grammars (CFGs) and interleaving conditionals, loops and tool calls with generation. That positioning separates it from template libraries, evaluation platforms and version management systems: the object of control is the generation process itself. The project is maintained by Microsoft in the guidance-ai/guidance repository.

## Positioning and core claim

Four terms in the README carry the definition. Steering means the model is actively guided during generation. Constrained generation means regex and CFG definitions bound the output. Interleaving control and generation means conditionals, loops and tool calls advance in the same execution flow as the model output. Programming paradigm means the artifact is a generation program rather than a longer text. Composability follows from the paradigm: a program can be split into functions and reused inside other programs, which a string prompt cannot do.

Around this definition, ordinary prompt tools and Guidance address different layers. The first layer asks how to state the requirement clearly; the second asks what is permitted at each step of generation. Many problems usually filed under prompt engineering are in fact generation-control problems. The model did not misread the instruction; the output boundary, option space, structural grammar or step order was never explicitly restricted.

## Requests and boundaries

A typical case is a model asked to choose one of A, B, C and D. It answers with an explanation, so the instruction is tightened to output only the letter, and the reply still carries a trailing period that breaks the downstream parser. Rewriting the wording raises the success rate without guaranteeing the boundary. A requirement written in natural language is a request; a grammar is a constraint.

Let $G$ be the language defined by a regex or a CFG and $x$ the prompt. Without constraints the model maximises probability over all candidate strings; with constraints the search space shrinks to $L(G)$:

$$
\\hat{y}=\\arg\\max_{y\\in L(G)} p(y\\mid x)
$$

At implementation level, the decoder masks illegal tokens at each step according to the current grammar state. As long as the backend fully supports Guidance's constraint mechanisms, the output is structurally confined to $L(G)$. The README attaches this premise to CFG constraints: full backend support is what makes the guarantee hold, and the guarantee degrades on backends without constraint support. Structural validity therefore stops depending on how well the model understood the instruction, while semantic correctness still depends on model capability and task design.

## Capabilities deliberately left out

The positioning is clearer from the other side. Guidance does not provide team-level prompt asset management; versioning, release and collaboration are outside its scope. It is not primarily an evaluation tool for regression testing and release gates, and it does not perform system-level program optimisation around an optimiser. It is a generation control layer for the controllability of output structure and of the generation flow.

The need for such a tool has a concrete origin. Unstable output formats, answers that must come from a fixed candidate set, output that must satisfy a structural grammar, and flows that need conditionals or tool calls along the way all depend on the model's behaviour when expressed in natural language. Expressed as explicit control logic, the boundary is decided in the execution layer. The cost rises accordingly: constraints must be designed, program structure must be maintained, and someone on the team must translate business rules into regex and grammar.

## Where it fits and where it does not

| Situation | Reason for fit |
|---|---|
| Output structure has to be stable | regex and CFG constraints act directly on the generation boundary |
| The answer comes from a finite candidate set | \`select()\` is more reliable than a natural-language request |
| The flow contains conditionals and loops | control flow can live in the same program |
| Tools must be called during generation | tool use is part of interleaved control |
| The team wants fewer rounds of wording edits | the problem becomes one of structure and control |

Conversely, when the main pain is not the generation process, introducing Guidance first brings limited benefit:

| Situation | More direct alternative |
|---|---|
| Prompt version management is the main issue | Langfuse Prompts |
| Prompt regression testing is the main issue | Promptfoo |
| System-level program optimisation is the main issue | DSPy |
| Only simple JSON output constraints are needed | Outlines may be lighter |

Set side by side, the two tables mark a fairly clear boundary. Guidance addresses problems where the generation process must be designed; problems where prompts must be governed belong to management tools. The responsibilities differ, and choosing the wrong tool raises complexity on both sides.

## Value from a delivery perspective

For delivery, Guidance offers controllable output, a designable generation flow, and structural constraints promoted from implicit requirement to explicit program, which reduces failure rates on high-risk format paths. The relevant measures are parse failure rates, format regressions and production incidents rather than copy quality. For a team whose output structure still depends on the model's compliance, adding execution-layer constraints is usually a better investment than another round of wording edits, provided the team accepts the engineering cost of writing and maintaining those constraints.
`;export{e as default};
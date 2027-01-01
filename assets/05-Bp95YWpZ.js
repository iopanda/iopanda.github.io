var e=`---
title: A CrewAI architecture for a course assistant: roles, task chain and flow governance
date: 2026-09-03
category: ai-basics
summary: A course assistant case that combines role design, a task chain, Crew and Flow separation, risk review and flow persistence in CrewAI.
tags: [ai-agent, framework, crewai, architecture]
keywords: [course assistant, crew and flow separation, risk review, human review, flow persistence]
draft: false
---

A student asks whether a course can be waived. The answer is usually not in the lecture notes; it lies across academic rules, the transcript and the student's enrolment record. A single agent asked directly tends to produce a polite but unsupported answer; several agents processing it in sequence may produce several contradictory inventions.

The value of the course assistant case is that it turns an apparently simple question into a teaching-service flow with retrieval, drafting, risk assessment, human review and possible resumption the next day.

## Scope of the scenario

If the assistant only answers course questions, one agent with retrieval is sufficient. A complete teaching scenario introduces more responsibilities: retrieve lecture notes and course rules, draft an answer, determine whether the request oversteps authority or involves privacy or grades, escalate to a human when necessary, retain flow state for accountability and recovery, and handle batch tasks such as generating personalized revision outlines for a class.

The system is then closer to a teaching-service process than to a question-answering bot. CrewAI's role in this case becomes clear: it can express roles, and it can express process.

## Role design

A course assistant generally does not need five or six specialized roles; a triangular structure is a more reliable starting point.

| Role | Main responsibility | Boundary |
|---|---|---|
| Material researcher | retrieve course material, rules and reference passages | does not grant final clearance |
| Answer writer | draft an answer from the material | does not decide high-risk answers |
| Risk reviewer | check privacy, grades, overreach and rule conflicts | does not perform broad material exploration |

The split aligns the knowledge domain with the responsibility domain: the researcher finds, the writer generates and the reviewer judges boundaries. Adding a coordinator, an evaluator and a summarizer at the start raises complexity quickly without a proportional gain. The number of roles is not equivalent to system capability.

## Task chain and ownership

Roles define actors; tasks define the execution skeleton. Each role's tasks should be sufficiently concrete.

| Task | Owner | Input | Output |
|---|---|---|---|
| Retrieve course material | researcher | question, course scope | relevant passages, rule references |
| Draft an answer | writer | passages, question | draft answer |
| Risk review | reviewer | draft, material, user identity | risk flags, whether a human is needed |
| Human review | human reviewer | draft, risk notes, context | approve, edit or reject |
| Final response | flow and system | approved result | final answer |

CrewAI makes task-role relationships explicit rather than merging them into a single general prompt. The human review row has a human as its owner, indicating that not every stage belongs to an agent.

## Separation of Crew and Flow

A sensible crew handles only the autonomous middle: the researcher retrieves, the writer drafts and the reviewer performs a first risk pass. It suits work requiring several specialties with an open-ended path, before system-level release.

The remaining decisions do not belong to the crew: when the flow starts, whether a high-risk hit goes directly to human review, how an approval timeout is handled, where to resume after approval, and which system-level checks and audits run before final output. These belong to the flow.

\`\`\`mermaid
flowchart TD
    A[start: receive question] --> B[precheck: classify and score risk]
    B --> C[crew_run: trigger content crew]
    C --> D{review_gate: risk level}
    D -->|low| E[output_validation]
    D -->|high| F["@human_feedback"]
    F --> G[resume_after_review]
    G --> E
    E --> H[final_validation: format, safety and citations]
    H --> I[finish: respond and record audit]
\`\`\`

The flow carries the system skeleton while the crew is a middle-stage collaborative module, which is a mature way to use CrewAI.

Three capabilities sit on three layers. Knowledge attaches to the role layer: the researcher reads notes, FAQ and course rules, while the reviewer reads safety boundaries, grading policy and privacy rules; the same index should not be flattened across all roles. Guardrails are deployed in layers: the role layer constrains a single role's output, and the flow layer decides whether the process continues and whether a human is required. Human feedback belongs in an explicit node such as the review gate with resumption semantics preserved, not in a confirmation dialog added afterwards.

Persistence is often treated as a technical detail here. Flow state should cover at least the question type, crew progress, whether research and a draft were produced, the risk verdict, whether a human is pending, the human feedback, and the release and audit summary. Persistence therefore stores the working scene of a teaching-service flow rather than chat history: the transcript records what the student asked, while the working scene determines the next operation.

## Applicability and framework perspective

The case satisfies four conditions at once: the system genuinely needs several roles but not unlimited expansion; it genuinely needs process control, and process control matters more than role count; it genuinely needs knowledge, guardrails, human feedback and recovery; and business semantics impose stronger constraints than low-level state-machine semantics.

Implementing the same system in LangGraph yields a first diagram of state, nodes, edges, checkpoint and interrupt; in CrewAI the first diagram consists of researcher, writer, reviewer, task chain and approval flow. Neither expression is superior: one takes a runtime perspective and the other a business-organization perspective.

Common problems cluster here as well: as the assistant grows complex, roles keep being added when the first question should be whether complexity comes from collaboration or from process; when Crew and Flow responsibilities are unclear, the system displays features of both group chat and workflow; when researcher and reviewer share every knowledge source, responsibility boundaries are contaminated; when human feedback comes last, high-risk actions have already run; and when persistence is treated as chat history, recovery is impossible when a failure occurs.

## Key points

- The course assistant starts from a triangular role structure that aligns knowledge domains with responsibilities.
- The Crew handles middle-stage content production; the Flow handles start, risk routing, approval, recovery and audit.
- Human feedback exists as an explicit node and is persisted together with flow state.
- Architectural clarity can be judged by the distinction between who produces content and who governs the process.
`;export{e as default};
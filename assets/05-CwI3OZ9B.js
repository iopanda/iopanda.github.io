var e=`---
title: A course-assistant agent on AutoGen: role network and governance boundaries
date: 2026-09-03
category: ai-basics
summary: A course teaching assistant on AutoGen starts from roles and message protocols, and exposes the permission, stop-condition, and audit boundaries that natural division of labor requires.
tags: [ai-agent, framework, autogen, architecture]
keywords: [course teaching assistant, role collaboration, message protocol, human review, permission boundary, governance boundary]
draft: false
---

Placing a course teaching assistant on AutoGen usually begins with a set of roles and the messages among them rather than with a state machine: who receives student questions, who retrieves lecture notes, who drafts, who reviews risk, and which messages flow between them.

That order reflects AutoGen's model. In LangGraph the same assistant starts from a state schema and an edge graph; in AutoGen it starts from a role network around student questions. The first diagram differs, and later design follows from it.

## Role division and message protocol

AutoGen requires the division-of-labor question first: how many roles are needed, what each receives and produces, and which actions need human confirmation. A schema is still needed, but usually later in the design.

A workable starting point:

| Role | Responsibility | Should not |
|---|---|---|
| UserProxy / Triage | receive student questions, decide whether human confirmation is needed | answer academic questions directly |
| Research | retrieve lecture notes, assignments, and the course calendar | make final answers or send messages to students |
| Writer | combine retrieved material into an answer | call grade or privacy-related tools |
| Review | check academic accuracy, privacy, and tone | bypass human review on its own |
| Scheduler | handle time-based actions such as reminders and deadlines | make academic judgments |

Adding roles inflates the message network, so restraint matters more than completeness. Architecture quality is determined by the message protocol, not by role names:

| Message | Meaning | Typical publisher | Typical receiver |
|---|---|---|---|
| StudentQuestion | a pending student question | Triage | Research |
| RetrievalResult | retrieved course material | Research | Writer |
| DraftAnswer | a draft answer awaiting review | Writer | Review |
| EscalateToHuman | a decision or answer requiring human confirmation | Review | Human Proxy |
| FinalAnswer | an answer ready to send | Human Proxy | Student |

If the protocol stays implicit, later governance has nothing to attach to. Which message means continue, which means escalate, and which means stop must be fixed in the type rather than left to a model's judgment.

Each message also needs enough locating information. A \`StudentQuestion\` holding only free text leaves the Review Agent unable to tell which student, which course, or whether authorization exists. Carrying the full raw context instead spreads private data across roles. Choosing the fields is permission design.

## Topic organization and high-risk path isolation

Topics separate paths by risk level: one for ordinary course questions, one for grades and privacy requests, one for approval and human review.

Different collaboration chains can then have different participants; high-risk messages never mix with ordinary questions; and when an external approval system arrives, the bridge point is clear. The assistant resembles a message collaboration system partitioned by topic rather than a chat interface.

Topics also carry subscription cost. Each added role must decide which topics it subscribes to. Broad subscriptions deliver irrelevant context and inflate prompts; narrow ones miss essential information. This is structurally the same as drawing service boundaries in a microservice estate.

## Limits of the collaboration intuition

Role division looks intuitive for three reasons. Research, writing, and review already form a workflow, so mapping them to roles needs little translation. The message flow is easy to demonstrate and observe. The pattern fits teaching and experiments, showing what multi-agent collaboration can offer.

The risks are equally clear. Control flow hides in conversation: when to keep retrieving, when to answer directly, and when to escalate may live only in role prompts, where they become unmanageable as the system grows. Permission boundaries blur: which of Research, Writer, and Review may call the grade lookup? Without strict binding between roles and tool permissions, privilege violations are hard to detect. Stop conditions remain vague, producing a system that collaborates actively while decision authority stays undefined. Recovery and audit grow harder: when a high-risk request needs human takeover only at round six, it is difficult to tell which conclusion is trustworthy, which role raised the flag, or which context the human takes over.

## Design constraints required before production

Production requires several additions: bind permissions explicitly to roles so grade lookups have specific callers; make message types explicit instead of conveying every semantic in natural language; fix stop conditions by defining who may terminate and when; force human escalation for high-risk requests; and convert session records into structured, replayable artifacts, or the audit trail remains a long chat transcript.

These constraints are not hard to write; the difficulty is committing early. In a demonstration the system closes cleanly and the constraints look redundant. When a real student asks a boundary-crossing question, the missing pieces are exactly those constraints.

## Framework comparison

First diagrams differ across frameworks:

| Framework | What the first diagram resembles |
|---|---|
| LangGraph | state and edges |
| OpenAI Agents SDK | handoff relations |
| CrewAI | organizations and tasks |
| AutoGen | role networks and message protocol |

On AutoGen the course assistant reads as a protocol-constrained multi-role collaboration rather than a service or a state machine. Its intuitiveness answers how work is split among roles; grades, privacy, approval, and governance require answers about authority, stopping, recovery, and accountability. The former suits initiation; the latter needs explicit boundaries added on top.

## Key points

- A course assistant on AutoGen begins with a role network and message protocol; schemas and flow follow.
- Message types, topic subscriptions, and stop conditions are the core conventions.
- Role-division intuitiveness suits teaching, while control flow, permissions, and audit blur across conversation.
- Production requires permission binding, explicit messages, fixed stop conditions, and structured audit records.
`;export{e as default};
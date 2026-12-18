var e=`---
title: Temporal architecture for a course-assistant agent: long-running workflows and recovery semantics
date: 2026-09-04
category: ai-basics
summary: Once a course assistant waits on approvals, receives callbacks, and advances across stages, the central problem becomes recovery semantics and the division of responsibilities in a long-running process.
tags: [framework, workflow, orchestration, temporal]
keywords: [course assistant, human-in-the-loop, long-running workflow, compensation, durable execution]
draft: false
---

A first draft of assignment feedback is generated on Monday morning and opened by the teacher on Wednesday evening. In between it was edited once, withdrawn and resent once, and survived a service restart. If such a process existed only in the memory of a single process, the progress accumulated during the wait would be lost entirely. This is where the complexity of a course-assistant system lies: it must preserve state across people, external systems, and several processing stages, then continue correctly after a long wait.

The main reason to introduce Temporal is not to run a nightly job or to add a task queue behind an agent. It is that the system's primary problem has shifted from the shape of an orchestration graph to the recovery semantics of the process. This section examines the layered design of a long-running process, its difference from batch schedulers, and the risks to address.

## From script to long-running business process

Several signals are individually unremarkable: the process waits for teacher approval or human review; it spans generation, review, and sending; it interacts with external systems asynchronously; a failed step cannot simply be re-executed from the beginning; and progress together with context must be stored durably. Once these conditions hold together, the nature of the process changes, and the script-level strategy of restarting on failure stops being applicable.

The cost of starting over shifts from recomputing to repeating external side effects: resending a batch of messages that already went out, or rebuilding a human review that was already approved. These are the steps most likely to cause trouble in a course assistant. Their effects on the outside world are visible, while the process itself has no record that the effect already occurred. What is needed is an execution model that persists progress and resumes from the correct position after a wait or a failure.

## A five-layer division of responsibilities

A workable split contains five layers. The workflow layer defines the overall processing path of the course assistant, decides the next action, and never touches external systems directly. The activity layer performs retrieval, generation, sending, state updates, and calls to external systems. The signal and event layer receives teacher approvals, student replies, and external callbacks. The timer layer handles timeout reminders, retry waits, and escalation paths. The compensation layer handles withdrawal, resending, and state rollback.

These five layers represent five kinds of semantics rather than five codebases. The distinction hinges on who owns time and who owns decisions: the workflow determines the next action, activities carry external operations that may fail, signals bring external input into the process, timers define the length of a wait, and compensation logic defines how to retreat after an error. The compensation layer is a design pattern at the workflow level; the platform supplies primitives such as durable execution, signals, and timers, while the compensation logic itself remains application code.

A single approval can involve three kinds of semantics at once. A signal waits for the teacher's decision, a timer covers the case where no response arrives and decides when to remind or escalate, and compensation logic handles the branch where approval succeeded but sending failed. If the three behaviours are spread across separate services, they are typically first examined together only after an incident.

## Difference from a batch DAG

Airflow is not the first choice here, not because it lacks capability, but because the two systems answer different questions. Airflow's scheduling model is centred on DAGs and batches, asking when a set of tasks runs and how it turned out. The course assistant's primary problem is a stateful workflow with a long lifetime, human-in-the-loop steps, external events, and a dependence on durable recovery.

A process can be drawn as a DAG, but the wait then appears as blank space between two edges. Behaviour required during that space, such as whether to nudge on timeout, whether to resend after a failed send following approval, or how to handle a student replying two days later, has nowhere to go in the graph. Such behaviour ends up as patches outside the graph, which are the first elements to be overlooked in an upgrade and rarely receive the review and testing applied to the main path.

## Main implementation risks

Idempotency ranks first. Activities that send notifications, write state, or call external systems are executed again when retried or when their results were not recorded, and the duplication is externally visible: a student receives two identical feedback messages, or state is written back to an earlier stage. When a workflow recovers, Temporal replays workflow code to rebuild state and does not re-invoke completed activities; the idempotency requirement therefore comes from activity retry semantics and crash recovery, not from workflow replay itself. Since retry is part of the normal execution path, idempotency should be a default requirement for every activity with side effects.

Compensation ranks second. Withdrawal and resending must be steps the business can actually execute, not exception-handling fragments in code. A notification that has been sent cannot be recalled; all that remains is to send a correction. If compensation is not repeatable, running it again during recovery produces a second correction, and the recovery path becomes a new source of risk.

The complexity of the process definition ranks third. Every additional kind of wait or escalation path adds a layer of state.

## An assessment checklist

Before adopting the engine, four categories can be listed for the course assistant: which steps wait for human input, which wait for external callbacks, which failures require compensation, and which activities must be idempotent. Descriptions should be concrete enough to name an action, such as "wait for the instructor to confirm the wording of the feedback", rather than a general "wait for approval".

The checklist should end with a conclusion: what the system lacks is task scheduling capability, or a durable workflow engine with recovery semantics.
`;export{e as default};
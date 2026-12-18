var e=`---
title: "Multi-agent systems: single-agent limits and the cost of role division"
date: 2026-09-03
category: ai-basics
summary: Role division mitigates context limits, conflicting rules and long-flow control in single agents; MetaGPT shows the gains, while communication, cascading errors and token cost define the trade-off.
tags: [ai-agent, multi-agent]
keywords: [multi-agent system, role conflict, MetaGPT, standard operating procedure, context window]
draft: false
---

When one system prompt requires strict grading with mandatory deductions and warm encouragement in the same context, the model typically settles into a compromise: deductions become lenient and the encouragement turns generic. Two behavioral rules compete inside one context; the model's capacity is not the primary cause. A course assistant that already has a model, a loop, context, tools and memory meets the same constraint again when retrieval, grading, question generation and adjudication are required at once.

The sections below define multi-agent systems and their implementation forms, examine three limits of a single agent, use MetaGPT to illustrate role pipelines and their experimental support, and set out four costs, applicability conditions and a default decision. The central conclusion is that a multi-agent system exchanges organizational complexity for context isolation, consistent role instructions and verifiable intermediate artifacts. Communication overhead, cascading errors, attribution difficulty and token consumption are the price; when decomposition is weak or the gain is unproven, a single agent remains the default.

## Definition and implementation forms

A multi-agent system consists of several role-shaped agent units that share a task according to explicit responsibilities, rather than one general-purpose agent carrying all the work. Role-shaped means that each unit holds one clear role whose behavioral boundary is defined by a role card (system prompt), a tool set and a memory scope.

A single agent is a bundle of model, loop, context, tools and memory. A multi-agent system copies that bundle into units, gives each unit its own role card, tools and memory, and adds a coordination protocol between units that fixes command relations, message content, artifact format and termination conditions. Most implementations use one model with N different system prompts and tool sets; mixed models are possible but bring additional cost and quality trade-offs. The new structure lies in the organizational layer between units, not in the model itself. "Multi-agent" and "multiple model processes" therefore describe different things: the first is an organizational form, the second an arrangement of computing resources.

Related terms include role, orchestration, artifact and standard operating procedure (SOP). The course assistant's grading task illustrates the split. One unit would have to act as a record retriever, a rubric-based grader and a comment writer; three separate units can each load only the material and rules relevant to their duty.

| Dimension | Single all-purpose agent | Role-based multi-agent |
|---|---|---|
| Role card | One card; rules interfere as it grows | One per unit, short and focused |
| Context | All material enters one window | Split by role, held independently |
| Flow | One loop runs to completion | Artifacts pass step by step, each checkable |
| Error localization | Search the entire trajectory | Locate by role and step |
| Cost | One task's call chain | N calls plus communication, higher cost |

\`\`\`text
┌──────────────────────────────────────────────────────┐
│ Application layer: course-assistant product         │
│   student questions / assignment grading             │
├──────────────────────────────────────────────────────┤
│ Orchestration layer (new in this chapter)            │
│   ├─ Command relations: orchestrator / pipeline /    │
│   │   debate                                         │
│   ├─ Transferred: messages and structured results    │
│   └─ Termination: aggregation, verdict, timeout      │
├──────────────────────────────────────────────────────┤
│ Unit layer: role agents (each from five elements)    │
│   retriever │ grader │ question writer │ judge       │
└──────────────────────────────────────────────────────┘
\`\`\`

The layered structure concentrates complexity in the orchestration layer. Every additional unit adds a prompt to maintain, several messages to transmit and one more failure point to diagnose; the growth in unit count also enlarges the observation surface of the system.

## Three limits of a single agent

### Context capacity

A single context window must hold the full lecture notes, the learner's long-term profile, the grading rubric, question templates and conversation history. When the total exceeds the window, material is truncated; forcing it in also dilutes attention, so each source receives less attention and the link between instructions and key facts weakens. After the split, the retriever loads only the material index, the grader only the rubric, and the question writer only the templates. Each unit's context shrinks and its relevance to the task rises, which usually improves the quality of a single call.

### Conflicting role instructions

Strict grading rules and encouraging feedback rules compete when both are active in one context. When behavioral rules enter a system prompt in sequence, later rules do not necessarily override earlier ones; the model compromises, so deductions are skipped and feedback becomes boilerplate. Assigning the two duties to separate units keeps each role card internally consistent, raises the probability that the model follows instructions literally, and makes behavior more reproducible.

### Verifiability of long flows

A flow such as "retrieve, plan, grade, report" contains more than a dozen steps, and any deviation in an intermediate step is inherited and amplified downstream. A single loop leaves only a full trajectory with no checkable boundaries, so locating an error requires replaying the whole flow. Division converts retrieved passages, computed values and draft comments into separate artifacts that can be inspected and rerun. Fault localization shrinks from replaying the trajectory to verifying a specific artifact.

## MetaGPT's role pipeline and experimental evidence

MetaGPT (2023) organizes a software project as a software-company process. After a one-line requirement arrives, the product manager writes a product requirements document (PRD), the architect writes the system design, the project manager breaks down tasks, the engineer implements code, and the QA engineer writes tests and verifies runnability. Its core expression is \`Code = SOP(Team)\`: a human team's standard operating procedure is frozen into a role pipeline, and each role emits a structured document such as a PRD, system design or test report. Documents pass between roles as artifacts; downstream roles work from them, and errors can be traced to a specific document. Structured documents also provide a stable interface, letting roles exchange fields and constraints and reducing reliance on implicit premises in conversation.

The role ablation study provides evidence for the gains. With only the engineer role, executability is 1.0, meaning the code does not run, and human revision cost is 10. Adding the product manager, architect and project manager raises executability to 4.0 and lowers revision cost to 2.5. The ablation covers these four configurations; the QA engineer belongs to the full five-role team but is not a column in that table. The gain comes from two sources: shorter, more focused role prompts and intermediate documents that are auditable and can be rolled back.

| MetaGPT role | Output | Course-assistant counterpart |
|---|---|---|
| Product manager | PRD | Question breakdown: type, materials needed, output requirements |
| Architect | System design | Answer blueprint: sections cited, tools called, structure |
| Engineer | Code implementation | Answer body, assembled from retrieved passages |
| QA engineer | Test cases and runnability check | Answer self-check: sources cited, format valid, conclusions consistent |

The skeleton below shows the "division of labor plus artifact relay" structure. In a real system each \`act()\` is a model call with its own system prompt; the example uses a fake model to make role cards and artifact handoff visible.

\`\`\`python
# team_skeleton.py: a multi-agent "software team" skeleton — role cards and artifact hand-off
# In a real system each act() is a model call with its own system prompt;
# a fake model stands in to expose the division of labor and artifact relay.

def fake_pm(requirement: str) -> str:
    # product manager: turn a one-line requirement into a PRD
    return "PRD: 'daily question' = question selection + auto-grading + progress-based selection; see requirement-pool.md"

def fake_arch(prd: str) -> str:
    # architect: turn the PRD into a system design
    return "Design: add data/scores.db and quiz.py; reuse the long-term profile table; see design.md"

def fake_engineer(design: str) -> str:
    # engineer: turn the design into code
    return "Code: quiz.py implements question selection and scoring; py_compile passes; see quiz.py"

def fake_qa(code: str) -> str:
    # QA: verify runnability
    return "Tests: 3 cases pass (normal / no question available / repeat practice); see test_report.md"

FAKE_MODEL = {"pm": fake_pm, "architect": fake_arch,
              "engineer": fake_engineer, "qa": fake_qa}

class RoleAgent:
    """One role agent = a role name + an exclusive system prompt"""

    def __init__(self, name: str):
        self.name = name
        self.system_prompt = "Act as the %s. Produce only this role's artifact and do not take over another role's work." % name

    def act(self, upstream_artifact: str) -> str:
        """Turn the upstream artifact into this role's artifact and pass it on"""
        return FAKE_MODEL[self.name](upstream_artifact)

if __name__ == "__main__":
    pipeline = [RoleAgent(n) for n in ["pm", "architect", "engineer", "qa"]]
    artifact = "One-line requirement: add a 'daily question' feature to the course assistant"
    for agent in pipeline:
        artifact = agent.act(artifact)
        print("[%s] produced -> %s" % (agent.name, artifact))
\`\`\`

Running the skeleton prints four lines, each one the previous role's artifact reworked by the next role. The constraint encoded in the code is that each role produces only its own artifact and does not take over another role's work.

## Four costs of division

| Cost | Manifestation | Direction |
|---|---|---|
| Communication | Messages travel between units; the count grows roughly with the square of roles; idle conversation may occur | Constrain message schema and rounds; set timeouts |
| Cascading error | An upstream deviation becomes a complete wrong conclusion downstream | Validate artifacts at stage entry; retain rollback versions |
| Attribution | When the final conclusion is wrong, decomposition, retrieval, grading and aggregation cannot be separated | Log each step's input and output; track artifacts by role |
| Token cost | N units each carry a context; the same material is read repeatedly | Set budget caps and unit-count limits |

Anthropic reports measurements from its multi-agent research system: a multi-agent system consumes about 15 times the tokens of a chat interaction, while a single agent consumes about 4 times. The gap comes from units running in parallel, each carrying its own context, and from multiple rounds of coordination. Quality and control are the gains; tokens and latency are the costs. Whether the value of a task covers an order-of-magnitude token budget is the question to answer before deployment.

## Applicability and the default decision

Three initial criteria screen candidate tasks: the task must require two or more mutually exclusive skill sets or knowledge domains; it must be decomposable into subtasks with clear boundaries that can be checked independently; and each subtask must be completable by a unit with a small context and a handful of tools. Only when all three hold does multi-agent design become warranted.

The reverse conditions are equally explicit. A single-domain question answerable in one turn, such as the difference between a primary key and a foreign key, needs one agent; splitting spends the budget on planning. A task that cannot be decomposed, such as naming a piece of code, yields no subtasks for the orchestration layer to schedule. When subtasks are tightly coupled and must share the same latest state, the synchronization cost of splitting may exceed the gain. Without a stable evaluation method, multi-agent multiplies the failure surface by N; evaluation should be established before the structure is expanded.

The default decision stays fixed: do not introduce multi-agent when a single agent can complete the task; proceed to collaboration-pattern selection only when the benefit can be measured and the cost can be budgeted.

## Key points

- A multi-agent system consists of role-shaped units and a coordination protocol; the difference lies in the organizational layer, and the model can be identical.
- The three limits of a single agent are context capacity, conflicting role instructions and verifiability of long flows; division answers them with isolated contexts, separate role cards and artifacts.
- MetaGPT uses \`Code = SOP(Team)\` to turn a software team into a document pipeline, and its ablation shows that adding roles cuts human revision cost.
- Division adds communication cost, cascading errors, attribution difficulty and token consumption; Anthropic reports about 15 times the token consumption of a chat interaction for multi-agent systems.
- Multi-agent is worth considering only when all three initial criteria hold; otherwise a single agent remains the default.
`;export{e as default};
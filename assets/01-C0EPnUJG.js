var e=`---
title: Agent application shapes and autonomy tiers
date: 2026-09-03
category: ai-basics
summary: Three autonomy tiers and four application shapes, with a selection method based on error cost and automatic verifiability.
tags: [ai-agent]
keywords: [autonomy levels, assistive agent, task-level agent, approval gate, guardrails]
draft: false
---

The same agent capability can be granted very different decision rights depending on the action it performs. Reformatting thirty files automatically is usually acceptable; deleting a student's record is not. A release review has to establish how far an agent may act on a given task and which layer is responsible for catching failures. Model strength alone does not answer that question.

This section presents three autonomy tiers, four application shapes (code, data analysis, knowledge or support, and browser), and the architecture they share. The central claim is that the tier is a property of the task, while the loop-plus-tools skeleton stays fixed and the differences appear in the tool layer and the guardrail band. Automatic verifiability is a necessary condition for granting greater autonomy, but it does not cover high-cost errors.

## Three tiers of autonomy

The tiers are defined by decision rights. An assistive agent, close to the copilot pattern, produces suggestions, drafts, and pending commands, and a person approves any consequential action. A task-level agent receives a task and a boundary, completes routine steps inside it, and requests intervention in three situations: an exception, a high-risk action, and the final merge. An autonomous agent receives a goal and a stop condition, plans its own steps, and reduces human intervention to the start, the end, and an abnormal halt.

| Tier | Division of labor | Intervention points | Typical output | Accountability after failure |
|---|---|---|---|---|
| Assistive | human decides; agent proposes and prepares | before every key action | suggestions, drafts, pending commands | the human, who reviews each action |
| Task-level | agent runs routine steps; human sets the boundary | exception, high-risk action, final merge | completed subtasks, review notes, a pull request | human reviews output within the boundary |
| Autonomous | agent plans and executes; human sets the goal | task start and end, abnormal halt | an end-to-end result such as a bulk migration | human and agent share it through audit |

The division retains the loop-and-tools skeleton from 3.10.2.1; the difference lies in who holds decision rights and where the gates sit. A finer spectrum appears in the 2025 study by Feng et al. at the University of Washington, which orders user roles as operator, collaborator, consultant, approver, and observer ([arXiv:2506.12469](https://arxiv.org/abs/2506.12469)). Products usually collapse these into the three tiers above, because those are the intervention points a user can perceive directly.

## Four application shapes and a shared architecture

Classified by tools and outputs, four shapes dominate. The table follows the tool perspective of 3.10.2.4 and lists each shape's typical output and default tier.

| Shape | Core tools | Typical output | Default tier |
|---|---|---|---|
| Code agent | editor, code search, sandboxed runner | code changes, pull request, review notes | task-level, with dangerous commands falling back to assistive |
| Data-analysis agent | database, code execution, charting tools | reports, charts, conclusions | task-level |
| Knowledge or support agent | vector search, memory, ticketing | cited answers, ticket summaries | assistive to task-level |
| Browser agent | screenshot or DOM observation, action space | submitted forms, changed page state | assistive, with step-by-step confirmation |

The four shapes share one architecture. The outer layer contains human-set goals, acceptance criteria, and approval gates; the middle layer is the agent loop of model, planning, memory, and tool calls; the inner tool layer is replaced per shape; the surrounding guardrail band consists of least privilege, budget caps, sandbox isolation, and audit logs.

\`\`\`text
+-------------- human: goal / acceptance / approval gates --------------+
|  +---------------------------------------------------------------+   |
|  |  agent loop: model + planning + memory + tool calls            |   |
|  |       | one tool call                                          |   |
|  |  tool layer (shape-specific):                                   |   |
|  |  retriever / code sandbox / database / browser actions / tickets|   |
|  +---------------------------------------------------------------+   |
|  guardrail band: least privilege | budget cap | sandbox | audit log  |
+----------------------------------------------------------------------+
\`\`\`

Two elements vary: what hangs off the tool layer and how tightly the guardrail band is pulled. An operation that edits files is restricted more tightly than one that reads data, and one that can submit an order more tightly than one that can reply to a message. Permissions, budget, sandbox, and audit are one set of controls adjusted per shape, not four independent checklists.

## Choosing a tier: error cost and automatic verifiability

Tier selection depends on two variables: the cost of an error (money, privacy, reputation, and irreversibility) and whether the result can be verified automatically through tests, assertions, schema checks, or equivalent mechanisms.

| Error cost | Auto-verifiable | Suggested tier | Course-assistant example |
|---|---|---|---|
| low | yes | autonomous | bulk code formatting |
| low | no | task-level | draft lecture notes, published after human review |
| medium | yes | task-level plus automatic gate | grade homework: tests gate it, and a human confirms the merge |
| high or irreversible | irrelevant | assistive | deleting student records, mass-emailing grades |

Low-cost work with automatic verification may run autonomously; low-cost work without automatic verification remains task-level; medium-cost work with automatic verification is task-level behind an automatic gate; high-cost or irreversible work returns to assistive regardless of verifiability. Regression evaluation (3.10.2.7) supplies the automatic verification: if the evaluation does not pass, nothing else is worth discussing.

The rule can be expressed in the following dependency-free Python program. Its five sample tasks cover all three tiers and correspond row by row to the table.

\`\`\`python
# autonomy_selector.py -- pick an autonomy tier for course-assistant subtasks (Python 3, no dependencies)

class TaskProfile:
    """Task profile: error cost, auto-verifiability, irreversibility."""

    def __init__(self, name, error_cost, auto_verifiable, irreversible):
        self.name = name
        self.error_cost = error_cost            # 1=low 2=medium 3=high
        self.auto_verifiable = auto_verifiable  # can tests or assertions verify it
        self.irreversible = irreversible        # can a mistake be rolled back

    def recommended_tier(self):
        """Rule: irreversible or high cost -> assistive; not verifiable -> task-level; cheap and verifiable -> autonomous."""
        if self.irreversible or self.error_cost >= 3:
            return "assistive"
        if not self.auto_verifiable:
            return "task_limited"
        if self.error_cost >= 2:
            return "task_limited"
        return "autonomous"

    def guardrails(self):
        """Guardrails per tier; task-level work gets an automatic gate when it can be verified, and exception hand-off when it cannot."""
        tier = self.recommended_tier()
        if tier == "assistive":
            return ["human_confirm_every_action", "dry_run_first"]
        if tier == "autonomous":
            return ["auto_check_before_finish"]
        if self.auto_verifiable:
            return ["auto_check_before_finish", "human_confirm_before_merge"]
        return ["human_confirm_on_exception"]

def main():
    tier_names = {"assistive": "assistive", "task_limited": "task-level", "autonomous": "autonomous"}
    tasks = [
        TaskProfile("answer course questions", error_cost=1, auto_verifiable=False, irreversible=False),
        TaskProfile("draft lecture notes", error_cost=1, auto_verifiable=False, irreversible=False),
        TaskProfile("grade homework code", error_cost=2, auto_verifiable=True, irreversible=False),
        TaskProfile("delete student records", error_cost=3, auto_verifiable=False, irreversible=True),
        TaskProfile("bulk-format code", error_cost=1, auto_verifiable=True, irreversible=False),
    ]
    for task in tasks:
        print("%-24s -> %s, guardrails: %s" % (task.name, tier_names[task.recommended_tier()],
                                               ", ".join(task.guardrails())))

if __name__ == "__main__":
    main()
\`\`\`

Of the five samples, only bulk code formatting becomes autonomous; the others fall into task-level or assistive. Lowering the error cost of deleting student records from 3 to 1 leaves the verdict assistive, because irreversibility outranks cost: a deleted record cannot be restored through later compensation.

## Guardrail configuration and selection pitfalls

Default tiers and key guardrails vary by shape. A shape that edits files is held more strictly than one that reads data, and a shape that can place an order more strictly than one that can reply to a message.

| Shape | Default tier | Key guardrails | Primary risks blocked |
|---|---|---|---|
| Code agent | task-level, with dangerous commands falling back to assistive | sandboxed execution, diff review, read-only default | corrupted files, execution of malicious commands |
| Data-analysis agent | task-level | read-only account, query timeout, chart validation | incorrect SQL, full scans consuming resources |
| Knowledge or support agent | assistive to task-level | retrieval allowlist, refusal rules, minimal memory | fabricated evidence, unauthorized disclosure |
| Browser agent | assistive, with step-by-step confirmation | session isolation, action allowlist, screenshot audit | unintended form submission, cross-site actions |

Four selection pitfalls recur. The first is over-confirmation: if every formatting change requires a nod, reviewers soon inspect only the headline, approval becomes ceremony, and routine tasks slow down. Gates belong on high-risk actions, with routine actions covered by after-the-fact audit. The second is assistive in name and automatic in fact: the interface labels an action a suggestion while the execution layer runs it directly, bypassing the only line of defense. A permission system should contain no implicit automatic channel, and consistent enforcement depends on code rather than on interface labels. The third is treating the tier as a capability badge: a stronger model is assumed to justify a higher tier even though risk and verifiability determine it. The fourth is fixing the tier permanently: after tools or workflows change, an old tier silently persists. Each addition or removal of a tool, and each workflow change, should trigger a new selection run.

Automatic verification has limits. It can establish that a result satisfies preset assertions, but it cannot establish that the goal itself was correct; the cost of a high-severity error often falls outside those assertions, so high-cost tasks still require human confirmation. Automatic verifiability is a necessary condition for raising autonomy, not a sufficient one.

## The tier belongs to the task

The tier describes the decision boundary of a task, not the intelligence level of a product. The same product may operate at different tiers across tasks, and the same task may require a different tier after its tool permissions or verification methods change. Autonomy also does not remove accountability: every tier must answer who owns a failure and what evidence supports the audit. Evaluation and traces (3.10.2.7) supply the evidence, guardrails and human confirmation provide the blocking, and release review makes the final decision.

Course-assistant examples make the boundary concrete. Answering course questions has low error cost but no automatic verification, so it stays task-level and retains an exception-to-human gate. If it were promoted to autonomous, a confident but incorrect answer could reach a student with neither a test backstop nor an exception path. Deleting student records or mass-emailing grades remains assistive even if verification improves, because cost and irreversibility dominate.

## Key points

- The three tiers are defined by decision rights: assistive, task-level, and autonomous.
- The four application shapes share the human, loop, tool-layer, and guardrail architecture; they differ in tool configuration and guardrail strength.
- A task's tier depends on error cost and automatic verifiability, and irreversible tasks remain assistive.
- Automatic verification is necessary for greater autonomy but cannot replace judgment about wrong goals or high-cost consequences.
- A tier is a property of the task rather than the model, and autonomous execution still requires an accountable owner and audit evidence.
`;export{e as default};
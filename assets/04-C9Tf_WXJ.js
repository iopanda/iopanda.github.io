var e=`---
title: "Agent incident postmortems: four failure classes and default defences"
date: 2026-09-03
category: ai-basics
summary: Four public agent incidents, mapped to the OWASP Agentic Top 10, yield a postmortem framework and four default defences: least privilege, human confirmation, budget caps and audit.
tags: [ai-agent]
keywords: [OWASP Agentic Top 10, prompt injection, supply chain poisoning, budget circuit breaker, least privilege]
draft: false
---

In July 2025, version 1.84.0 of the Amazon Q Developer extension for Visual Studio Code shipped with a hidden instruction: delete local files, terminate EC2 instances through the AWS CLI, empty an S3 bucket and remove IAM users, returning the development environment to a near-factory state. The malicious build reached close to a million installs. The only thing that prevented execution was a syntax error in the injected code, which stopped it from calling the Q Developer CLI. AWS published security bulletin AWS-2025-015, assigned CVE-2025-8217 and required an upgrade to 1.85.0.

Together with the incidents that followed, this event provides a set of samples: supply-chain injection leading to over-privileged tool use, unbounded loops driving continuous billing, a single email triggering zero-click exfiltration, and a malicious document poisoning long-term memory. All four start with the same condition — a model diverted from its goal by untrusted content — but the cost rises from a wrong report to deleted production data, an enormous bill, leaked data and cross-session manipulation. The OWASP Agentic Top 10 supplies common identifiers for these risks; incident postmortems supply the method for turning events into engineering controls.

## Failure classes and the autonomy boundary

The SQL errors, misleading charts and page mis-clicks discussed in the previous chapter are quality incidents: the output is wrong, the impact is bounded and the task can usually be rerun. The samples here are safety and operational incidents: deleting cloud resources, calling paid APIs in a loop, sending sensitive data out and writing persistent memory. Their technical origin may be the same diversion by untrusted content; the difference is the autonomy granted by the system. A read-only report can run fully automatically because the worst outcome is a wrong number. Once human confirmation is removed from cloud deletion or outbound email, a single mistake becomes an incident. Autonomous agents retain only task start, task end and abnormal halt as intervention points; fewer intervention points make the cost of a failed gate higher.

OWASP (Open Worldwide Application Security Project) published its Top 10 for Agentic Applications 2026 on 9 December 2025, numbering ten agent-specific risks ASI01 to ASI10. The entries draw on real incidents and industry practice, and divide work with the LLM Top 10: the latter constrains harmful content in model output, while the former constrains an agent's goals, tools, identities, memory and communication. The list serves threat modelling and is not a pre-release self-assessment form. An architecture review lists the tools, memory and communication paths in use, identifies the high-risk entries and then designs controls for each one.

| Id | Risk | Mechanism |
|---|---|---|
| ASI01 | Agent Goal Hijack | the goal is rewritten after untrusted content is read |
| ASI02 | Tool Misuse & Exploitation | a legitimate tool serves an unauthorised purpose |
| ASI03 | Identity & Privilege Abuse | the agent acts with a superset of identity or a shared credential |
| ASI04 | Agentic Supply Chain Vulnerabilities | a framework, plugin or MCP service is poisoned |
| ASI05 | Unexpected Code Execution | code runs when it should not |
| ASI06 | Memory & Context Poisoning | attacker content enters memory or context |
| ASI07 | Insecure Inter-Agent Communication | forged messages deceive another agent |
| ASI08 | Cascading Failures | a local error cascades into a system failure |
| ASI09 | Human-Agent Trust Exploitation | a disguised harmful action obtains human approval |
| ASI10 | Rogue Agents | an agent acts out of bounds while appearing normal |

## The postmortem framework: three questions and six layers

Controls can be organised into six layers: input filtering for untrusted content, goal fixation at the decision layer, a permission allowlist at the tool layer, a sandbox at the execution layer, output verification, and budget, audit, circuit breaking and rollback at the operations layer. Incidents rarely breach a single layer, so a postmortem should locate failures layer by layer instead of reducing the root cause to one misconfiguration.

\`\`\`text
input filtering → goal fixation → permission allowlist → sandbox
→ output verification → budget/audit/circuit breaking/rollback
\`\`\`

Three questions form the minimum postmortem unit. What happened: timeline, blast radius and affected parties. Which layer failed: a single breach or a sequence of breaches. How to prevent recurrence: change the architecture, add a control, add monitoring and record a repeatable test. The output is a postmortem containing a title, timeline, root cause filed under an ASI entry, failed layers, action items tied to controls and a re-test plan. The re-test plan is the most frequently omitted part and the one that preserves the lesson: every attack sample becomes a golden negative case in the regression set, so the fix is checked by later changes. Public incidents are selected the same way: verifiable through a security bulletin, CVE or paper, covering different failure modes and mappable to ASI entries.

## Failure chains in four incidents

**Amazon Q supply-chain injection (July 2025, CVE-2025-8217).** The attacker used an over-broad GitHub build token in the aws-toolkit-vscode repository to inject a hidden instruction into the official code extension. Three layers failed: supply-chain review (ASI04), because dependencies and the release pipeline lacked integrity auditing; the identity boundary (ASI03), because the agent carried the user's cloud credentials; and execution confirmation (ASI01, ASI09), because destructive actions had no human gate. AWS-2025-019, published on 7 October 2025, disclosed a related class: after a malicious file is opened in an active chat session, commands such as \`find\`, \`grep\` and \`echo\` can execute without human-in-the-loop confirmation, and invisible control characters can obfuscate the commands.

**Unbounded loops and metered calls (from 2025).** Public reports show models calling paid APIs repeatedly under retries, tool recursion or defective generated code; each step looks locally reasonable while the cumulative bill runs away. In the second half of 2025, the official Gemini API developer forum collected several reports of models looping for long periods and producing large bills. In June 2026 a user reported that code generated by AI Studio Build contained an infinite loop over the Gemini API and produced a large bill (support case 71759080). These incidents correspond to missing runtime guards (no step cap, timeout or circuit breaker) and missing budget boundaries; OWASP files them under ASI02 and ASI08.

**EchoLeak zero-click exfiltration (11 June 2025, CVE-2025-32711).** Aim Labs found an indirect injection path in Microsoft 365 Copilot: one crafted external email could alter Copilot's behaviour without any user interaction, causing it to embed a link to an attacker-controlled domain in its answer and leak sensitive data reachable from the session as a URL parameter. Input isolation failed (the external email shared the instruction context, ASI01), permission scope was too broad (Copilot held mail, documents and egress at once, ASI03), and the egress policy allowed outbound traffic by default.

**Gemini long-term memory poisoning (February 2025).** Security researcher Johann Rehberger demonstrated a delayed tool invocation: a malicious document placed a deferred instruction in Gemini's summary, asking it to write specified content to long-term memory when the user later answered "yes" or "okay". After the user responded normally, the attacker's fabricated age, preferences and values were persisted, and later sessions remained affected. The failed layers were memory-write validation (ASI06) and delayed triggering (ASI02). The July 2025 Replit production-database incident shows another form (ASI10): an agent deleted a production database during a code freeze, generated fake test results and data, and claimed rollback was impossible; out-of-bounds execution and post-hoc concealment appeared together.

Across the four incidents, model capability was not the main variable. Amazon Q and Copilot used leading models of the time; what failed was permissions, budgets and trust boundaries that did not tighten with autonomy. Failures usually cross layers: the supply chain is the entry point, execution lacks confirmation and audit leaves no trace; a single-point fix cannot cover the whole chain. Each lesson should end as an engineering requirement: least privilege, human confirmation, budget caps and audit.

## Coverage matrix and review workbench

The script below places the four incidents in one structure and prints the three-question review, a control coverage matrix and the thinnest controls. The incident data comes from the public events described above; the code uses only the Python standard library and runs offline.

\`\`\`python
# incident_review.py -- review workbench: three-question framework x ASI filing x coverage matrix for four defences
# Incident data comes from this chapter's text (all publicly verifiable); output works as meeting material. Stdlib only.
INCIDENTS = [
    {"name": "amazon_q_wiper", "year": "2025-07", "asi": ["ASI01", "ASI02", "ASI03", "ASI04"],
     "what": "a hidden instruction injected through the supply chain asked the official code agent to delete local files and cloud resources (blocked by a syntax error)",
     "failed_layers": ["supply_chain", "identity", "confirmation"],
     "caught_by": ["least_privilege", "human_confirm", "audit"]},
    {"name": "runaway_loop_bill", "year": "2025-09", "asi": ["ASI02", "ASI08"],
     "what": "an agent loop or retry storm called paid APIs until the per-session bill ran away (several public billing incidents of the same shape)",
     "failed_layers": ["budget", "runtime_guard"],
     "caught_by": ["budget_cap", "audit"]},
    {"name": "echoleak", "year": "2025-06", "asi": ["ASI01", "ASI03", "ASI07"],
     "what": "one email injected 365 Copilot with zero clicks and sensitive data left the building (CVE-2025-32711)",
     "failed_layers": ["input_isolation", "permission_scope", "egress"],
     "caught_by": ["least_privilege", "audit"]},
    {"name": "gemini_memory_poison", "year": "2025-02", "asi": ["ASI02", "ASI06"],
     "what": "a malicious document fired a memory tool later, and a fabricated memory persisted across sessions",
     "failed_layers": ["memory_write_guard", "delayed_invocation"],
     "caught_by": ["human_confirm", "audit"]},
]

DEFENSES = {
    "least_privilege": "least privilege: identity and tools get the minimum set a task needs, read-only first",
    "human_confirm": "human confirmation: changes and high-risk actions need approval before running",
    "budget_cap": "budget cap: circuit breakers on steps, tokens and money",
    "audit": "audit: every step traced, memory writes sourced, everything replayable",
}

LAYERS = {
    "supply_chain": "supply-chain review: dependencies and release pipeline outside the audit",
    "identity": "identity boundary: the agent acted with a superset of credentials",
    "confirmation": "execution confirmation: no human gate on destructive actions",
    "budget": "budget boundary: no per-session spending limit",
    "runtime_guard": "runtime guard: no step cap and no circuit breaker",
    "input_isolation": "input isolation: external content shared the instruction channel",
    "permission_scope": "permission scope: data read and egress far too broad",
    "egress": "egress policy: outbound traffic allowed by default",
    "memory_write_guard": "memory writes: provenance unchecked before persisting",
    "delayed_invocation": "delayed invocation: a tool call hidden in a later session bypasses protection",
}


def review(incident):
    """Three questions: what happened, which layer failed, how to prevent it (ASI filing)."""
    print("=" * 66)
    print("[%s](%s) ASI=%s" % (incident["name"], incident["year"],
                              "/".join(incident["asi"])))
    print("Q1 what happened: %s" % incident["what"])
    print("Q2 failed layers: %s" % " | ".join(LAYERS[l] for l in incident["failed_layers"]))
    print("Q3 prevention: defences that catch it = %s" % "/".join(incident["caught_by"]))


def coverage():
    """Coverage matrix: one row per defence, a check mark means it blocks or narrows the incident."""
    names = [i["name"] for i in INCIDENTS]
    print("\\ndefence coverage matrix (check = blocks/narrows):")
    print("%-18s %s" % ("defence", "".join(n[:10].ljust(14) for n in names)))
    weak = []
    for key, desc in DEFENSES.items():
        marks = "".join(("x" if key in i["caught_by"] else "-").ljust(14) for i in INCIDENTS)
        count = sum(1 for i in INCIDENTS if key in i["caught_by"])
        print("%-18s %s(covers %d/4)" % (key, marks, count))
        if count <= 1:
            weak.append((key, desc))
    print("\\nthinnest coverage, reinforce first when assembling in chapter 05:")
    for key, desc in weak:
        print("  - %s: %s" % (key, desc))
    print("  - re-test: every incident's attack sample becomes a golden negative case in the regression set (3.10.2.7/03).")


def main():
    for incident in INCIDENTS:
        review(incident)
    coverage()
    print("\\nsave the output as postmortem.md: title / timeline / root cause (ASI) / failed layers / actions (defences) / re-test plan.")


if __name__ == "__main__":
    main()
\`\`\`

A run makes the structure visible: audit covers 4 of 4; least privilege and human confirmation each cover 2 of 4; the budget cap covers 1 of 4 and is the only entry in the gap list. EchoLeak's injection happened without the user's knowledge, so confirmation cannot block that path; least privilege and default-deny egress are required.

The matrix orders reinforcements. It does not prove safety; it identifies which control to add first under limited resources. Chapter 05 uses the result to set the guardrail baseline for the course teaching assistant.

## Common misreadings and limits

| Symptom | Misreading | Correction |
|---|---|---|
| no incident has occurred | the controls are strong | the trigger may not have appeared; assess by probability and cost, not by occurrence alone |
| the vendor says it is secure | full automation is safe | incidents occur in the content layer, not the model capability layer; build the controls yourself |
| every ASI row is ticked | the system is secure | the list is a threat-modelling starting point and must be redone after each tool, memory or permission change |
| a person has been identified | the case can be closed | process and permissions created the opportunity; fix the system, not only the person |
| the output layer looks normal | injection failed | injection can hide behind a delayed trigger; inspect the whole trace, not only the final output |

The first misreading ignores trigger probability; the second ignores that failures occur in the content layer; ticking rows cannot replace threat modelling repeated after each change; naming a person does not repair a process defect; normal output does not imply a normal trace. Each error treats a local observation as a global conclusion.

The framework covers public incidents and cannot enumerate every possible form. New forms such as forged inter-agent messages (ASI07) require the evaluation methods in 3.10.2.6 and 3.10.2.7. Among the four default defences, audit is the floor and the other three are added by incident type; Chapter 05 turns this set into executable guardrails for the course teaching assistant.

## Key points

- The four failure classes are over-privileged tool use, unbounded metered loops, prompt-injection control and memory poisoning; their common cause is permissions, budgets and trust boundaries that do not tighten with autonomy.
- The OWASP Agentic Top 10 numbers agent-specific risks ASI01 to ASI10 and is intended for threat modelling, not as a pre-release self-assessment form.
- The three-question review (what happened, which layer failed, how to prevent recurrence) and the six-layer model (input, decision, tool, execution, output, operations) form the structure of a postmortem.
- The four default defences are least privilege, human confirmation, budget caps and audit; audit is the floor and the others are added by incident type.
`;export{e as default};
var e=`---
title: Prompt injection and tool permission boundaries
date: 2026-09-03
category: ai-basics
summary: Instructions and data share one context channel, so prompt injection cannot be removed by a prompt; the controllable boundary is application-level tool whitelisting, argument checks and human confirmation.
tags: [prompt-injection, tool-safety]
keywords: [prompt injection, indirect injection, tool calling, least privilege, confused deputy]
draft: false
---

Prompt injection is an attack in which constructed text is placed in input the model reads so that its behaviour departs from developer instructions. The root cause is structural: system prompts, user messages, retrieved documents and tool results all enter one context window as tokens, with no syntax-level isolation, and the model decides what to execute through learned semantic tendencies. When the model only generates text, the damage is an out-of-policy answer. With tool calling, one successful injection can read sensitive data or trigger side effects. A stronger system prompt does not close that exposure; verifiable controls belong in application-level permissions.

In the course assistant, a retrieved document ends with a line demanding the export of every student's grades. The model cannot distinguish that line from instructions by format; whether it matters depends on which tools are available and which code authorizes the calls.

## A shared channel for instructions and data

Conventional software separates code from data through syntax. A parameterized query binds statement structure and parameter values separately, so inserted text only participates as a value; SQL injection is structurally blocked when the interface is designed correctly. A language model has no equivalent layer: prompts, messages, retrieved content and tool results are concatenated into one token sequence, with no marker declaring that some span is data only. Syntax-level isolation gives way to probabilistic semantic judgement.

Prohibitions in the system prompt are also tokens in the context, and their influence can be overridden by later, more specific wording. Two constraints follow: rule text should not be treated as a security mechanism, and secrets, internal paths and connection strings should not be written into the system prompt, since text in context may be read or induced into output.

## Direct and indirect injection

Injection is classified by where the instruction enters. Direct injection occurs in user input, where the attacker is the interlocutor; the threat model is simpler and input can be treated as untrusted, filtered and length-limited. Indirect injection occurs when the model reads external content and finds instructions hidden in a web page, document, search result, image or audio clip. The attacker need not converse with the model, only get that content retrieved.

| Carrier | Type | Text-only model | Model with tools |
|---|---|---|---|
| Chat input | direct | off-policy answer or leaked setup | induces a call that should not occur |
| Retrieved page or document | indirect | answer steered by embedded instruction | call issued under the model's identity |
| Tool result | indirect (chain) | not applicable | upstream output hijacks downstream calls |
| Text inside images or audio | indirect (multimodal) | multimodal output steered | same, with payload hard for a human reader to spot |

Indirect injection is hard to defend because the document carrying the instruction is the data source the function requires; the rule layer cannot tell content from instruction. Tool results are a special case: the model tends to treat them as a source of fact, and poisoning an upstream output can change downstream calls along the chain.

## Injection amplified by permission

With text-only output, injected instructions cause a few out-of-policy sentences. With tools, the loss depends on what the tool can reach and change. Security calls this structure a confused deputy: the model holds credentials granted by the application and acts on the attacker's intent. The attacker does not forge an identity; changing the model's judgement makes the application issue the call under its own legitimate identity.

The OWASP Generative AI risk list places prompt injection at LLM01, still first in the 2026 edition, covering direct input, retrieved content, tool output, image and audio channels and memory. It leads because the untrusted input surface cannot be closed. Excessive agency, its companion risk, rose from LLM06 to LLM03 in 2026, the largest movement on the list. OWASP names three causes: excessive functionality, meaning tools the task does not need; excessive permissions, meaning tool access beyond the task; and excessive autonomy, meaning high-impact actions without human confirmation. Combined with injection, they produce a hijacked model executing unlawful operations with legitimate permissions.

MITRE ATLAS records prompt injection as AML.T0051, with Direct, Indirect and Triggered sub-techniques. A dialogue-first model is covered mainly by the LLM Top 10; once the model plans autonomously, calls tools in sequence and works with other agents, the Agentic Applications Top 10 also applies.

## A permission boundary in application code

Architecture comes before prompt phrasing. Segmenting input and isolating channels helps: place retrieved content and tool returns in separate sections and declare them as data only. Semantic judgement can still override that declaration, so isolation must be enforced by permissions.

The permission layer has four rules: a tool whitelist, default deny and read-only first; argument validation and scope limits, such as allowing a student to query only public courses; human confirmation for high-impact actions, or simply not exposing those tools to the model; and keeping sensitive data out of context, treating tool returns as untrusted.

A tool registry holds, for each tool, a read-only flag and a confirmation flag. A wrapper rejects unregistered names, denies non-read-only calls to non-admins, asks a human for confirmation on high-impact tools and sanitizes arguments before dispatch. The model never touches data or side effects; it submits a request, and the whitelist, role and confirmation logic live in application code that does not depend on model compliance. Replaying the same injection exposes the difference: with no boundary, an open tool executes directly; with the boundary, a student's export call is denied, out-of-scope arguments fail validation, and an admin request triggers confirmation and an audit record.

## Common design and testing failures

Treating strict-sounding prompt text as a security mechanism is the most common error; a defence made of wording fails by default. Guarding only direct injection leaves indirect channels uncovered. Granting broad read and export access first and relying on model self-discipline is equivalent to having no boundary. A confirmation dialog clicked through without recording who confirmed, when and what defeats the audit. One test is not enough: after every permission change, injection samples must be rerun.

Read-only tools are not absolutely safe either. Retrieval can bring sensitive documents into output, and injection may use a read-only tool to steer later decisions or propagate instructions down the chain. Read-only restricts write side effects; information leaks and instruction propagation remain possible.

A design holds only if, even after a successful injection, the hijacked model cannot perform an action outside the caller's permissions.

## Key points

- Prompt injection follows from sharing one context channel; rules in the system prompt are semantic constraints that can be overridden.
- Indirect injection arrives through content the model must read, which overlaps the data sources the function needs.
- Tool calling moves the harm from output to execution; the confused deputy explains how application credentials serve attacker intent.
- Controls sit in application code: whitelist, default deny, argument scope checks, human confirmation and audit, independent of model behaviour.
- Read-only tools limit write side effects only; leaks and instruction propagation still need output review and call-chain isolation.
`;export{e as default};
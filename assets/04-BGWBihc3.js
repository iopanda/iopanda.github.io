var e=`---
title: Permission, metadata and evaluation layers in multi-user retrieval platforms
date: 2026-09-03
category: ai-basics
summary: How RAGFlow treats permissions, resource sharing, metadata governance and retrieval testing as platform concerns, and when that layer is warranted.
tags: [framework, rag, retrieval, ragflow, permissions, evaluation, platform]
keywords: [permission model, resource sharing, metadata governance, retrieval testing, platform operations]
draft: false
---

A retrieval prototype built by a three-person team can reach demo stage in two weeks: documents are uploaded, questions are submitted, and answers return with sources. Once the prototype expands to an entire school, the first month exposes problems that have little to do with model quality: an internal draft that is not yet public appears in student search results, a knowledge base created by a lecturer is invisible to colleagues, and no one can identify the owner responsible for maintaining a given document.

These failures are organisational rather than model-level. RAGFlow differs from retrieval frameworks centred on single requests because it treats team collaboration, permissions, resource sharing and dataset retrieval testing as part of the same product design from the start. Its scope covers both how developers write code and how an organisation operates a knowledge layer.

## Three layers of permission control

The permission documentation separates access control into team membership, resource sharing scope and resource operation permissions. The first layer determines whether a member belongs to a team, the second determines which resources are visible, and the third determines which operations are permitted.

This decomposition turns ambiguous incidents into independently diagnosable faults. A member who cannot see a document and a member who cannot edit a dataset have different problems and different fixes. A single-layer permission design collapses both into one switch, which then swings between excessive openness and complete restriction.

The default resource model matters as much as the layers. Knowledge bases, agents, memories, search apps and chat are all modelled as shared resources with boundaries. A framework that constructs a retriever inside application code has no resource entity, so permissions have nowhere to attach.

Sharing introduces a set of concrete design questions. Is the sharing scope defined per team or per dataset? Which resources can a new member see by default, and does each one require explicit authorisation? If a document moves from lecturer-only to student-visible, must previously generated answers change as well? None of these questions arise in a single-user prototype, and none can be avoided in a multi-user deployment.

## Metadata as a governance record

The metadata documentation lists four sources: built-in fields, automatic generation, table column roles and manual maintenance. It lists filtering, restricting retrieval scope and analysing results as the principal uses.

The four sources cover four kinds of information. Built-in fields carry what the system already knows, such as source and timestamp. Automatic generation carries attributes extracted from content. Table column roles map columns that already exist in structured data. Manual maintenance carries information held only by the business side, such as owning department, sensitivity classification and expiry date.

A system that supports only manual maintenance sees operational cost grow linearly with document count. A system that supports only the first two cannot express business semantics. Providing positions for all four allows metadata to move from a temporary filter at query time to a governance field. It answers how to find a document, who is allowed to find it and how results are counted, and these three questions are interdependent in an organisational setting.

## Evaluation as a repeatable workflow

The retrieval testing guide prescribes an order: test recall, then chat, then agents. The diagnostic path runs backwards through parsing, chunking, metadata and retrieval parameters.

Running a few queries in a notebook and confirming that results look reasonable is a one-time action that ends when the session ends. Evaluation as a workflow requires re-running after every document update, chunk template change and retrieval parameter adjustment.

The requirement follows from the serial dependency between layers. A change in chunking strategy alters recall, a change in retrieval parameters alters chat quality, and connecting an agent introduces tool calls as additional variables. Without staged acceptance, every change lacks attribution: an improvement cannot be explained, and a regression cannot be traced to a layer.

A shared standard of judgement is a side effect of this workflow. When operations reports a decline in recall, engineering knows which layer to inspect. The workflow also requires a fixed test set accumulated from real questions: frequent conceptual questions, recurring process questions, rule-boundary cases and cross-chapter review questions. Keeping a few of each and running them before and after every change produces more stable conclusions than subjective impressions.

## When the platform layer becomes necessary

A platform layer shifts from interface preference to system requirement when several signals appear: multiple teams share knowledge bases, multiple roles manage agents and datasets, permissions and sharing scopes require governance, retrieval testing becomes routine, and parsing and chunking need to be visible and operable.

These signals share a property. None can be resolved by a single request; all are persistent state problems. An SDK can handle one request, but it cannot answer who may edit a document three months later. The value of a platform is that it models that state explicitly.

Conversely, for a single team with one knowledge base and weekly document updates, most of the platform layer remains unused for now. Paying in advance for a disorder that has not appeared is unnecessary, but the cost should be anticipated. Delayed adoption typically incurs index reconstruction and renewed communication of rules rather than licence fees.

## Key points

- Permissions are split into team membership, sharing scope and operation rights, separating visibility faults from editability faults.
- Four metadata sources — built-in fields, automatic generation, table column roles and manual maintenance — support filtering, access expression and reporting.
- Retrieval evaluation follows recall, chat and agent stages, with diagnosis traced through parsing, chunking, metadata and retrieval parameters.
- A platform layer becomes necessary once state problems appear that no single request can resolve; small single-team deployments can defer it.
`;export{e as default};
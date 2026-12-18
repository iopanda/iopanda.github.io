var e=`---
title: Tool Definition and Argument Validation: Selection Signals and the Pre-Execution Check
date: 2026-09-03
category: ai-basics
summary: A tool definition consists of a name, a description, and a parameter schema; the description determines selection, the schema constrains shape only, and application-side validation blocks out-of-range and missing arguments.
tags: [ai-agent, tool-use, tool-definition]
keywords: [tool definition, tool description, JSON Schema, argument validation, strict mode]
draft: false
---

A tool definition is the contract between model and application in function calling, with three elements: name, description, and parameter JSON schema. The name distinguishes tools and supports dispatch, the description determines whether the model selects the right tool, and the schema specifies the shape and fields of arguments. A deficiency in any element surfaces downstream as a selection error or an argument error.

Here, \`search_course\` and \`calculate_score\` are merely two strings to the model, which cannot infer purpose from a name. The only carrier of what the tool does and when to use it is the description. Description quality therefore drives selection; schema constraints are limited; and the types, ranges, and cross-field relationships of arguments must still be checked by the application before execution.

## The elements of a tool

Under function calling, a tool is a package of name, description, and parameter schema:

\`\`\`json
{
  "type": "function",
  "function": {
    "name": "search_course",
    "description": "Look up a module by id; returns its topic and chapter list",
    "parameters": {
      "type": "object",
      "properties": {
        "module_id": {
          "type": "string",
          "description": "Module id, for example 3.10.2.4"
        }
      },
      "required": ["module_id"]
    }
  }
}
\`\`\`

The responsibilities are distinct. The name is the unique identifier for invocation and dispatch and must map one-to-one onto a real function; its role is limited to distinction. The description is the manual the model reads and decides whether a tool is selected correctly. The parameter schema is a two-sided contract: the model generates against it, and the application validates against it.

| Element | Read by | Job |
|---|---|---|
| name | application and model | unique identifier for dispatch |
| description | model | purpose statement consulted during selection |
| parameter schema | model and application | shared basis for generation and validation |

## How descriptions drive selection

Tool selection matches the current question against the tool list: the model reads each description and chooses the entry that best addresses the question. The schema constrains argument shape, the name supplies identity, and only the description carries purpose and applicability.

A vague description has immediate consequences at the selection stage. If \`calculate_score\` is described only as "handles scores", the model may skip it entirely or route the calculation to \`search_course\` and then answer from the course catalogue. Neither outcome is an argument error; both are selection errors.

| Weak description | Strong description | Behaviour |
|---|---|---|
| "handles scores" | "Compute a grade: weight the score and return a band; use when a learner asks about marks, weighting, or bands" | weak: skipped or misrouted; strong: trigger is explicit |
| "looks up courses" | "Retrieve a module's topic and chapter list by module id; use when asked what a module covers" | weak: captures material queries too; strong: boundary is clear |
| "searches material" | "Keyword search over the course library, returning matching passages with sources; use for concept or mechanism questions" | weak: overlaps the course lookup; strong: knowledge questions only |

Three rules follow: state the trigger condition and return content; avoid generic verbs such as "handle", "manage", or "fetch", which annex neighbouring tools' questions; and write boundaries explicitly, since a course catalogue and a library passage are different sources.

An argument example is a low-cost improvement: "for example \`{\\"module_id\\": \\"31024\\"}\`" often enables a correct first attempt better than adjectives, because it supplies a concrete instance.

## The nature of schema constraints

In ordinary mode the schema is soft. Models are trained to emit valid JSON, but no mechanism guarantees that values fall inside the intended semantic ranges. Strict mode enforces schema conformance during decoding, yet the guarantee remains structural: \`score: 150\` is entirely valid in type and structure and entirely invalid in business terms.

The model does not share the application's domain knowledge. It does not know that the maximum score is 100 or that a course has three modules. Out-of-range arguments may produce a meaningless calculation, or may trigger a real side effect such as deleting data, submitting an order, or sending a message. Hence validation at both ends: the schema steers generation toward the right shape, and the application performs a semantic check before execution.

## Implementing the application-side check

\`\`\`python
# validators.py -- type, required field, and range checks; readable errors on failure
import json

TOOL_RULES = {
    "calculate_score": {
        "required": ["score"],
        "types": {"score": (int, float)},
        "range": {"score": (0, 100)},
    },
    "search_material": {
        "required": ["keyword"],
        "types": {"keyword": str, "top_k": int},
        "range": {"top_k": (1, 5)},
    },
}


def check_args(name: str, raw_args: str) -> tuple:
    """Return (ok, message); message is written for the model to act on."""
    try:
        args = json.loads(raw_args)
    except json.JSONDecodeError as err:
        return False, f"arguments is not valid JSON: {err}"
    rules = TOOL_RULES.get(name)
    if rules is None:
        return False, f"unknown tool: {name}"
    for field in rules["required"]:
        if field not in args:
            return False, f"missing required argument: {field}"
    for field, field_type in rules["types"].items():
        if field in args and not isinstance(args[field], field_type):
            return False, f"argument {field} should be {field_type.__name__}"
    for field, (low, high) in rules["range"].items():
        if field in args and not low <= args[field] <= high:
            return False, f"argument {field} out of range [{low}, {high}]"
    return True, "ok"
\`\`\`

A failed check should not terminate the program; the readable error goes back to the model. "Score must be between 0 and 100" is more useful than "invalid argument": the former supplies a direction for correction, while the latter only leads the model to repeat the same mistake.

The important constraint fields are type, required, enum, range, array item type, and \`additionalProperties: false\`. The last is required under strict mode and prevents the model from adding fields that were never defined.

## Limits of the validation layer

A schema cannot express cross-field dependencies. A rule such as "bonus points may not exceed half the exam score" belongs in a validation function. Descriptions and schemas must also be maintained together: if the description advertises \`top_k\` while the schema omits it, generated arguments will be rejected by the application's own validator and waste a round.

Long tool lists or verbose descriptions dilute the model's attention to each entry. When several tools cover one domain, they should be merged or grouped rather than submitted as a large set of separate descriptions.

Validation cannot substitute for authorization. Validation asks whether arguments are correct; authorization asks whether the call is permitted. No amount of checking on \`score\` prevents a call that should never have been issued, and tool output must be treated as untrusted input.

Recurring debugging symptoms: a model that always picks the same tool faces an overly broad description; one that ignores a validation error receives no legal range; a schema rejected by strict mode usually lacks \`additionalProperties: false\` or omits a property from \`required\`; and when selection rather than generation is suspected, pinning the tool with \`tool_choice\` gives a controlled comparison. The validator itself needs tests, since a missing branch defeats otherwise complete rules.

## Key points

- A tool comprises a name, a description, and a parameter schema, responsible for identity, selection, and shape.
- The description determines selection quality and should state trigger conditions, return content, and boundaries with adjacent tools.
- Schema and strict mode guarantee structural validity, not semantics or business ranges.
- Application-side validation covers types, required fields, ranges, and cross-field relationships, and its errors must be actionable for the model.
- Validation, authorization, and audit are distinct layers, and tool output is untrusted input.
`;export{e as default};
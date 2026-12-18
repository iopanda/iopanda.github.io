var e=`---
title: Function Calling: Separating Model Declaration from Application Execution
date: 2026-09-03
category: ai-basics
summary: Function calling separates the model's structured call declaration from application-side execution; this article covers the call loop, result feedback, and the boundaries of the mechanism.
tags: [ai-agent, tool-use, function-calling]
keywords: [function calling, tool call loop, JSON Schema, tool result, ReAct]
draft: false
---

Function calling is an interface contract between a model and an application. The model emits a structured declaration naming the tools it wants to invoke and the arguments they receive; the application parses that declaration, validates the arguments, executes the underlying function, and writes the result back into the conversation. The mechanism does not endow the model with execution capability. Its value lies in converting an intent to look something up into a request that can be executed, logged, and refused.

Two questions are routinely conflated. The model decides what to call; it cannot perform the call. The application performs the call; the tool and arguments come from the model. Function calling assigns these responsibilities to different parties, preserving the model's freedom of decision while leaving the application a place to intercept, record, and retry.

## Structure of a call declaration

After receiving the tool list, the model may answer with a \`tool_calls\` array:

\`\`\`json
{
  "role": "assistant",
  "tool_calls": [
    {
      "id": "call_9f8h2k",
      "type": "function",
      "function": {
        "name": "search_course",
        "arguments": "{\\"module_id\\": \\"3.10.2.4\\"}"
      }
    }
  ]
}
\`\`\`

The fields serve distinct purposes. \`name\` identifies the tool chosen from the list and allows the application to locate the real function. \`arguments\` holds the arguments the model generated against the parameter schema; it is serialized as a JSON string rather than an object, so the application must parse it. \`id\` is the unique identifier of the call and lets the application attach the result to the right request. \`type\` currently takes the value \`function\`, marking the call kind.

Structurally, \`tool_calls\` is structured output with a different recipient: application code rather than a human reader.

## Application-side control of execution

A model is a text generator, not an execution environment. Its weights contain no database connection, no HTTP client, and no notion of execution; they define a conditional distribution over the next token. Asked to write results directly into its answer, the model can only draw on parametric knowledge. "I checked, there are six chapters" is indistinguishable, as text, from a genuine lookup, and the application has no basis for verification. Hallucination and fact share one sentence, the hardest failure mode to diagnose.

Keeping execution on the application side yields four capabilities: argument validation, scoping of permissions, call logging, and retry on failure.

| Dimension | Model writes the result | Model declares, application executes |
|---|---|---|
| Source of truth | cannot separate fact from invention | checkable and reproducible |
| On failure | the model keeps papering over it | application catches the error and reports it back |
| Side-effect control | no interception point | can be blocked or permissioned before the call |
| Audit | no trace | arguments and results are logged |

## The four-step call loop

The loop consists of four actions: the application submits the JSON schema of every tool through the \`tools\` parameter; the model reads the user question and tool descriptions and either emits \`tool_calls\` or answers directly; the application parses the arguments, validates them, and calls the function; the result is appended as a message with \`role\` set to \`tool\`, after which the model is queried again until it emits no further calls.

\`\`\`
1. app sends tool list (tools, with schemas) alongside the messages
        |
        v
2. model decides: emit tool_calls (name + arguments), or plain text
        | has tool_calls
        v
3. app executes: json.loads -> validate -> call the real function
        |
        v
4. result appended with role:"tool", model called again -> back to 2
\`\`\`

Two message-format details matter. When an assistant message contains \`tool_calls\`, its \`content\` field is usually empty; a single reply can contain several \`tool_calls\`, which form parallel calls that the application executes and answers one by one. \`tool_choice\` controls the freedom of the decision: \`auto\` lets the model decide, \`none\` disables tools, \`required\` demands at least one call, and naming a tool forces that call.

\`\`\`python
import json
from openai import OpenAI

client = OpenAI()  # needs OPENAI_API_KEY; pass base_url for a local compatible server

TOOLS = [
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
                "required": ["module_id"],
            },
        },
    }
]

COURSE_INDEX = {"3.10.2.4": "Tool Use and Protocols: the agent's hands; 6 chapters."}


def search_course(module_id: str) -> str:  # real execution, app side
    return COURSE_INDEX.get(module_id, "module not found")


def run_once(user_text: str, max_steps: int = 3) -> str:
    messages = [{"role": "user", "content": user_text}]
    for _ in range(max_steps):
        msg = client.chat.completions.create(
            model="gpt-4o-mini", messages=messages, tools=TOOLS
        ).choices[0].message
        messages.append(msg)                # keep the assistant message, tool_calls included
        if not msg.tool_calls:              # no call declared -> this is the answer
            return msg.content
        for call in msg.tool_calls:         # the model only declared; execute now
            module_id = json.loads(call.function.arguments)["module_id"]
            messages.append({"role": "tool", "tool_call_id": call.id,
                             "content": search_course(module_id)})
    return "max steps reached"
\`\`\`

The fourth step is the one most often omitted. Without a \`tool\` message carrying the result, the model sees no observation and can only repeat the declaration or answer from parametric knowledge. The loop also needs a step limit, since a model may issue calls indefinitely.

## Comparison with the ReAct text protocol

The ReAct loop repeats Thought, Action, and Observation. Function calling does not alter that structure; it replaces the free-text Action slot with schema-constrained JSON and assigns the Observation slot to a \`tool\` message written by the application. Under this description, function calling is a ReAct action slot with structural constraints.

| Dimension | ReAct text protocol | Function calling |
|---|---|---|
| Action format | free text, e.g. \`Action: Search[3.10.2.4]\` | JSON: \`{"name": ..., "arguments": {...}}\` |
| Parsing | regex or keyword matching, fragile | parsed against the schema |
| Argument constraints | none; depends on model compliance | guided during generation, optionally strict |
| Requirements | any text model | a model that supports tools |

The text protocol's advantage is reach: a local or older model without tool support can still drive an agent through text actions. The two can coexist, with function calling as the primary path and text actions as a fallback for models without tool support; the cost is two parsing paths to maintain.

Fragility concentrates in parsing: free text requires regular expressions or keyword matching, rephrasing or extra whitespace can break a match, and a failed match in the action slot wastes the whole round. JSON fixes the agreement in the format.

## Guarantees and boundaries

The mechanism guarantees that a call declaration is valid JSON and conforms to the given schema. It does not guarantee that the correct tool was chosen or that the arguments are semantically sound. Tool selection depends on description quality, out-of-range arguments on application validation, and authorization and injection defense are outside its scope. A model can be induced to call a dangerous tool or fabricate arguments, and tool output is untrusted input.

Three failures dominate debugging: omitting \`json.loads\`, omitting the \`tool\` message, and omitting a step limit.

Function calling therefore provides reliability of form, not reliability of fact. This is precisely why execution remains on the application side: code that can refuse a call is more dependable than a promise written by a model.

## Key points

- The model emits declarations only; execution, validation, and logging are application responsibilities.
- \`arguments\` is a JSON string; \`id\` associates a result with its call.
- The \`tool\` message and a step limit are required for the loop to terminate correctly.
- Relative to the ReAct text protocol, function calling structures the Action and Observation slots.
- The schema guarantees shape, not selection, semantics, authorization, or input trust.
`;export{e as default};
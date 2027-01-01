var e=`---
title: A business API in front of inference: FastAPI validation, error semantics and health checks
date: 2026-09-02
category: ai-basics
summary: Explains what a business API adds in front of a model service, and implements schema validation, HTTP error semantics, forwarding and a downstream health probe with FastAPI.
tags: [model-deployment, fastapi]
keywords: [business API, Pydantic validation, forwarding proxy, health check, HTTP status codes]
draft: false
---

vLLM answers reliably, but exposing its port directly to a product delegates five responsibilities to every client: input constraints, error semantics, log redaction, health visibility, and coupling to internal details. A business API establishes a stable contract between those needs and the model service. It exposes a business shape externally while hiding the model protocol and deployment details internally. This section implements a minimal service with FastAPI, then discusses status codes, schema validation, forwarding, health checks, and the limits of the demonstration.

## What a business API owns

The model service assumes one thing about callers: that they construct valid requests. Valid requests execute; invalid ones fail the model service's own way. It does not bound question length, does not decide whether logs contain private data, and does not know whether the upstream model version changed. Exposing vLLM directly to a product means asking every client to fill those five gaps independently.

| Gap | Consequence of direct exposure | What the business API supplies |
|---|---|---|
| Input constraints | arbitrary length and content reach the GPU, wasting memory and compute | schema enforces \`Field(min_length=1, max_length=1000)\` |
| Error semantics | clients receive raw model-service errors and cannot tell whether to retry | failures map to 400, 422, 503 and defined meanings |
| Log redaction | original requests enter logs with their private content | the business layer decides what is recorded |
| Health visibility | no shared probe, so monitoring can only guess | \`/health\` answers whether the service can serve |
| Internal coupling | products hard-code model ID, port and parameters; upgrades require a product release | products submit a question and receive an answer |

Beyond the table, deployment details also need containment. Once \`Qwen/Qwen2.5-0.5B-Instruct\` appears in product code, changing the model requires a product release. Keeping it in the business API's configuration confines the change to one place. Forwarding adds a hop, but that hop is exactly where validation, error mapping, logging, and health checks belong.

## HTTP status codes and their meanings

Status codes separate caller faults from service faults: 2xx means accepted and completed, 4xx means the request itself is wrong, and 5xx means the service or a dependency is unavailable. Returning 200 for every failure removes the basis on which clients decide whether to retry, and it hides dependency outages.

| Status | Meaning | Belongs to | Scenario here | Client response |
|---|---|---|---|---|
| 200 | completed | — | \`/health\` succeeds; \`/ask\` returns an answer | parse the body |
| 400 | HTTP request cannot be processed | caller | malformed request line or headers, not a valid HTTP request | fix the request |
| 422 | parseable but violates the schema | caller | JSON syntax error, empty or overlong question, missing or mistyped field | correct according to \`detail\` |
| 503 | dependency temporarily unavailable | service | vLLM not started or restarting | retry later with exponential backoff |

The distinction between 400 and 422 is a matter of layer. FastAPI parses the body before Pydantic validation; unparseable JSON likewise triggers a validation error and returns 422 by default, with the JSON decode failure described in \`detail\`, rather than 400. A 400 typically corresponds to a request HTTP itself cannot process. In this implementation, field length, type, and JSON syntax errors therefore all belong to 422, and clients correct the request based on \`detail\`.

A wrong answer is still 200. Status codes describe whether transport and processing succeeded, not whether the content is correct. When the model produces an output that contradicts the facts, the HTTP layer still reports success; 503 only means the model service, as a dependency, is unavailable. Answer quality belongs to evaluation. The value of status codes is automated decisions: 4xx means change the request, 5xx means wait and retry, and retry policies and alert thresholds follow from that.

## Encoding product rules as schema

A schema is the JSON structure both sides agree on, defining fields, types, required keys, and value ranges. Without one, each client invents its own format and business code fills with type checks.

Pydantic declares that contract through Python type annotations. \`class Ask(BaseModel): question: str = Field(min_length=1, max_length=1000)\` requires a string field \`question\` of length 1 to 1000. FastAPI parses and validates before the handler runs: valid requests produce an \`Ask\` instance, invalid ones return 422 with details, and business code never executes.

Validation happens before the request reaches the model. Its benefit is keeping invalid payloads off the GPU: an empty question consumes no decoding step, and an overlong input consumes no KV cache. Stricter rules reduce waste but can also reject legitimate requests, so the length limit should follow product semantics. A schema cannot replace authentication, rate limiting, or content safety: it constrains the shape of input, not the identity of the caller, and it does not constrain the content of model output.

## Forwarding and timeout mapping

The forwarding path is product client → FastAPI (httpx) → vLLM → back the same way. The extra hop buys a single entry point; validation, error mapping, logging, and health checks all sit on the request's mandatory path. Externally, a product submits only \`{"question": "..."}\`. Internally, the service assembles an OpenAI-compatible chat payload with a fixed model ID, \`temperature=0\`, and \`max_tokens=160\`, extracts \`choices[0].message.content\`, and wraps it as \`{"answer": ...}\`. Products never see the model protocol, and protocol changes affect only this layer.

\`\`\`bash
pip install fastapi "uvicorn[standard]" httpx
\`\`\`

\`\`\`python
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import httpx

app = FastAPI(title="Course Assistant")
VLLM = "http://127.0.0.1:8000/v1/chat/completions"
class Ask(BaseModel):
    question: str = Field(min_length=1, max_length=1000)

@app.get("/health")
async def health():
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            r = await client.get("http://127.0.0.1:8000/v1/models")
            r.raise_for_status()
        return {"status":"ok"}
    except httpx.HTTPError:
        raise HTTPException(503, "model service unavailable")

@app.post("/ask")
async def ask(body: Ask):
    payload = {"model":"Qwen/Qwen2.5-0.5B-Instruct", "messages":[{"role":"user","content":body.question}], "temperature":0, "max_tokens":160}
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(VLLM, json=payload); r.raise_for_status()
        return {"answer": r.json()["choices"][0]["message"]["content"]}
    except httpx.HTTPError:
        raise HTTPException(503, "model service unavailable")
\`\`\`

\`Field\` on \`Ask\` rejects empty and overlong inputs with 422; \`/ask\` translates the business shape into a chat payload and extracts the content; \`/health\` probes the downstream. Start vLLM as in the previous chapter, then run \`uvicorn finetune.src.api:app --host 127.0.0.1 --port 8080\`, open \`http://127.0.0.1:8080/docs\`, or call \`/health\` and \`/ask\`. \`/health\` uses a 3-second timeout to fail fast, while \`/ask\` allows 60 seconds for a full generation; \`raise_for_status()\` turns any non-2xx upstream response into an exception that maps to 503, so clients see only the business API's error semantics.

FastAPI generates OpenAPI documentation from the \`Ask\` declaration, so the schema doubles as the contract document. As for the listening address, \`--host 127.0.0.1\` makes the service reachable only via the local loopback; switching to \`0.0.0.0\` makes this unauthenticated port reachable from any host on the LAN.

## Health checks and the limits of the demonstration

\`/health\` answers whether new requests can be served, giving load balancers, monitoring, and orchestrators a shared probe. Without it, a platform can only judge liveness from port connectivity, and a connected port may mean uvicorn is running while vLLM has stopped. The health check therefore actually contacts the downstream \`/v1/models\`, sets a 3-second timeout, returns \`{"status":"ok"}\` on success, and raises 503 on failure. A health check that always returns ok hides dependency failures. The choice of \`/v1/models\` rather than a generation endpoint reflects the need for a low-cost probe without side effects.

Health checks do not report model quality, response speed, or remaining capacity. A healthy service may still answer incorrectly or be slow enough to time out. The probe promises only that the dependency is reachable, not that performance is acceptable.

| Symptom | Action | Cause |
|---|---|---|
| \`/docs\` does not open | confirm uvicorn is running and the port is free | service not started or port taken |
| \`/health\` returns 503 | start vLLM and confirm it listens on 8000 | the health check actually probes the dependency |
| \`/ask\` returns 422 | inspect \`detail\` to separate JSON decode errors from field validation errors | body is not valid JSON or violates the schema |
| 400 returned | check request method and headers | the HTTP-layer request cannot be processed |
| curl hangs for a long time | add \`--max-time\` and inspect vLLM logs | forwarding is slow or the model service is blocked |
| empty strings accepted | check for a missing \`min_length=1\` | validation rule not active |

Record health's 200, a normal \`/ask\`, the 422 for an empty question, and the 503 from health after vLLM is stopped in \`reports/api-smoke-test.md\`. The service passes acceptance when each status matches its definition and the service listens only on \`127.0.0.1\`.

The demonstration API has no authentication, no rate limiting, and no log redaction, and errors may expose internal details. It suits local learning only. Exposing it to the public internet is equivalent to granting GPU and model access and allowing it to be used as a stepping stone. Authentication, TLS, keys, and permissions belong to the deployment chapter. Before that is addressed, the service needs measurement under realistic request shapes, which is the subject of the next chapter.
`;export{e as default};
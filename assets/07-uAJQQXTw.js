var e=`---
title: Deployment and operations: immutable images and a minimal operational loop
date: 2026-09-02
category: ai-basics
summary: Packaging an inference service as an immutable image and adding version records, health checks, logs, metrics and rollback yields a minimal deliverable operational loop.
tags: [model-deployment, operations]
keywords: [container image, immutable delivery, health check, rollback, log redaction]
draft: false
---

A local run at \`127.0.0.1:8080\` demonstrates only that the code works in the current environment. A deliverable service also depends on a Python version, exact dependency versions, environment variables, startup order and GPU drivers, and those conditions rarely reproduce themselves on another machine. Deployment failures mostly come from environment differences: a missing dependency, a mismatched version or a different startup path. Such failures are expensive to diagnose because the exception is often raised inside a package that was never installed.

## Immutable images and reproducible delivery

A container packages code and runtime into an immutable image: base system, language runtime, libraries, configuration files and start command all live inside it. Any machine with a container engine starts the same environment from the same command, so the deliverable changes from a code copy plus installation notes into a tagged image. This follows the same principle as pinning a performance baseline or a quantization experiment: anything that affects the result should be fixed and recorded. Reproducibility is also a precondition for debugging, because only a definite image version explains what actually runs in production.

| Concept | Meaning | Role | Property |
|---|---|---|---|
| Dockerfile | Declarative script that builds the image | Build input | Readable, reviewable, versionable |
| Image | Build product, a filesystem snapshot plus metadata | Static artifact | Immutable, identified by ID and tag |
| Container | Running instance started from an image | Runtime unit | Startable, stoppable, deletable, isolated |

The three form a one-way chain: edit the Dockerfile, run \`docker build\` to obtain a new image, then \`docker run\` to start a container. One image can start multiple independent containers, and writes inside a container never flow back into the image. Immutability is the value: once built, the content no longer changes, so delivery hands over a definite image rather than a dependency list that drifts over time, and rollback returns to the previous definite image without reinstalling anything. A container differs from a virtual machine in that it shares the host kernel and isolates only processes and the filesystem, which makes startup faster but does not turn isolation into a security boundary.

\`\`\`mermaid
flowchart LR
 A[Dockerfile] --> B[docker build: image]
 B --> C[docker run: container]
 C --> D[/health]
 D --> E[logs, metrics, alerts]
 E --> F[roll back to previous image on failure]
\`\`\`

## Building the image and container networking

Create \`finetune/Dockerfile\` at the project root:

\`\`\`dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY finetune/src/api.py /app/finetune/src/api.py
RUN pip install --no-cache-dir fastapi "uvicorn[standard]" httpx
EXPOSE 8080
CMD ["uvicorn", "finetune.src.api:app", "--host", "0.0.0.0", "--port", "8080"]
\`\`\`

\`FROM\` pins the base image, since pinned versions are a precondition for reproducibility. \`COPY\` packs only the business file \`api.py\`; model weights remain in the controlled GPU environment and do not enter the image. \`RUN\` installs runtime dependencies. \`EXPOSE 8080\` is documentation only and opens no port. \`CMD\` defines the start command; the process listens on \`0.0.0.0:8080\` because a host loopback address does not exist inside the container, so it must bind all of its own interfaces and let port mapping determine reachability.

\`\`\`bash
docker build -f finetune/Dockerfile -t course-api:0.1 .
docker run --rm -p 127.0.0.1:8080:8080 course-api:0.1
\`\`\`

\`-p 127.0.0.1:8080:8080\` maps the host loopback port to container port 8080, so only the local machine can reach it. The \`127.0.0.1\` in \`api.py\` now points at the container itself and cannot be assumed to reach vLLM on the host; before connecting the model service, internal addresses, authentication and network policy need explicit design. \`/health\` is expected to return 503 at this point, precisely because the model dependency is not attached to the same network.

## The semantic limits of health checks

A health check reports whether the process and its declared dependencies are alive and responsive. A 200 from \`/health\` means the process is listening and the dependencies work as declared, which is what an orchestrator uses to decide whether to restart a container or remove it from traffic.

The check does not report whether answers are correct, whether weights are ready, whether the service is overloaded or whether it is safe. A 200 proves the request path is open, not that output quality holds; a passing check can coexist with degrading answers, so it cannot replace metrics and alerts. The demo probes only the API while capacity was measured through \`/ask\`; a probe that forever covers only \`/health\` will be systematically more optimistic than real experience. Production health checks therefore probe the real inference path with synthetic prompts and response validation, and separate two meanings: liveness decides whether to restart a dead process, readiness decides whether to route traffic when dependencies are not ready.

The 503 in this chapter shows a health check working faithfully. It converts "model dependency not ready" into an observable status code without hiding the failure or reporting API liveness as overall availability.

## Version records, rollback and a minimal checklist

The tag \`course-api:0.1\` is a movable name for humans; the image ID and digest fingerprint the content. Records must keep both tag and digest, or "what 0.1 points to" can change afterwards and rollback loses its target.

A release consists of the image tag, the model ID and, when applicable, an adapter hash. Recording the image without the model leaves API and model mismatched after rollback, so the failure persists; this is the other side of keeping weights out of the image, and the model version must be recorded separately. Rollback relies on immutability: when a new version fails, stop the new container and start a verified tag, and the old code and data remain intact. At demo scale rollback is two commands; at production scale it grows into blue-green deployment, canary release and automatic rollback. Evidence decides when to roll back: sustained health failures, or error rate and P95 crossing alert thresholds.

| Item | Record or perform | Purpose |
|---|---|---|
| Version | image tag, model ID, adapter hash | Recover the exact running version |
| Health | \`/health\` state, model dependency state | Separate API from model failures |
| Metrics | requests, P95, 503s, GPU memory | Detect capacity decay |
| Logs | request ID, duration, error code | Debug without recording sensitive text |
| Rollback | stop new container, start verified tag | Recover quickly |

Logs support debugging, but requests may contain user questions. Metadata such as request ID, duration, error code and output token count locates most problems; recording raw text copies user data onto every machine. The project records metadata by default and redacts before storing anything further.

Metrics describe the current state; alerts decide when to notify an on-call engineer. Capacity limits should become thresholds, for example P95 above two seconds for one minute or a 503 rate above one percent. Metrics without thresholds serve only post-hoc analysis, and the mean is a poor alert signal, so percentiles matter. The checklist is minimal because each entry maps to a concrete failure: version mismatch, dependency not ready, capacity decay, inability to diagnose and inability to recover. A new field should be justified by the failure it addresses, or logs become storage that nobody reads.

## The gap between demo and production

The container in this chapter is a local demo: loopback only, no authentication and no rate limiting. It is not authorized for public deployment. Exposed as is, it hands an unprotected inference API to any caller.

| Capability | Demo | Production requirement |
|---|---|---|
| Authentication | none, any local process | identity authentication and authorization |
| Transport | plain HTTP | TLS with certificate rotation |
| Secrets | hardcoded or empty | injected at runtime, never in the image |
| Permissions | default user | least privilege, non-root, read-only filesystem |
| Data | stateless | backup, encryption and retention policy |
| Review | personal commit | image signing and supply-chain scanning |

Secrets must never be written into an image. Images are distributed, retained and rolled back, so a secret written into one spreads to every replica and historical version; secrets belong in the runtime environment and should be injected at startup. A container does not protect secrets, restrict permissions or manage model licences; those remain the deployer's responsibility, and containerization changes no licence terms. The path from demo to production is a set of independently verifiable checkpoints: add authentication and TLS, move secrets into a secret manager, then tighten permissions. Exposing the port while skipping these steps is the boundary this chapter keeps emphasizing.

## Key points

- The deliverable is an image, not a code copy; immutability makes environment consistency and rollback deterministic.
- Containers share the host kernel, so their isolation is limited and does not constitute a security boundary.
- Health checks verify process and dependency responsiveness, not output quality; liveness and readiness require separate implementations.
- Release records must include image tag, digest, model ID and adapter hash for rollback to have a target.
- Logs default to redacted metadata; metrics track percentiles and alert thresholds must derive from capacity evidence.
`;export{e as default};
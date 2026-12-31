# NFR checklist: non-functional requirements with numbers

Reference for the `architecture` skill. Gather these before designing.
Numeric where possible; "fast", "scalable", and "secure" are not
requirements. Mark unknowns as unknowns with an owner and a date to
resolve — do not invent numbers to fill the form.

## Load and scale
- [ ] Users/requests today; expected in 1 year; peak-to-average ratio
- [ ] Read/write ratio; largest payloads; batch vs interactive mix
- [ ] Data volume today and growth rate; retention period
- [ ] Geographic distribution; data-residency constraints

## Performance
- [ ] Latency budget per user-visible operation (p50/p95/p99)
- [ ] Throughput targets; concurrency limits
- [ ] Startup/cold-start constraints; background job deadlines

## Availability and reliability
- [ ] Availability target and what downtime costs (money, trust, SLA)
- [ ] RTO/RPO: how fast must it recover, how much data loss is OK
- [ ] Degraded-mode expectations: what must keep working when parts fail
- [ ] Consistency needs per dataset: strong, read-your-writes, eventual

## Security and compliance
- [ ] Authentication/authorization model; tenant isolation
- [ ] Data classification; PII handling; encryption in transit/at rest
- [ ] Audit requirements; regulatory scope (GDPR, SOC 2, industry rules)
- [ ] Threat model sketch: who attacks, what they want, blast radius

## Operability
- [ ] Who operates it, team size and skills, on-call expectations
- [ ] Deployment frequency; rollback requirements; feature flags
- [ ] Observability needs: logs, metrics, traces, alerting thresholds
- [ ] Cost ceiling: infrastructure budget and its growth limits

## Constraints
- [ ] Existing systems it must integrate with; mandated technologies
- [ ] Deadlines and what is fixed vs negotiable (scope, date, quality)
- [ ] Team boundaries: who owns what; Conway's law is a constraint,
      not a suggestion

## Revisit triggers
- [ ] The observable conditions that reopen this design (load, cost,
      team size, vendor change), written into the ADR

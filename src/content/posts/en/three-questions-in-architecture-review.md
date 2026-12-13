---
title: The three questions every architecture review should ask
date: 2026-11-06
category: architecture
summary: Skip the tech selection for a moment and ask about boundaries, failure, and the exit path.
tags: [architecture, review, decisions]
---

Reviews usually go off the rails the moment people start comparing middleware. What actually decides whether a design survives is something else entirely.

## One: where is the boundary

Which state does this service own exclusively? Which data is it allowed to read straight out of someone else's database? Systems with fuzzy boundaries end up as a blob, one "let's just read it for now" at a time.

I ask for a diagram of **every call that crosses a boundary, and what happens when it fails.** If we cannot draw it, the boundary is not thought through yet.

## Two: what is the worst case

Not "what if a machine dies", but partial failure — a half-open network, a downstream that slows down, retries that amplify. Timeouts, idempotency, and degrading gracefully: miss any one of the three and a local fault becomes a global one.

## Three: what is the exit path

If this has to be replaced in six months, what does that cost? Can the data move? How many callers have to change?

Designing without an exit path is allowed — as long as it is written down: **this is a one-off investment; replacing it means a rewrite.** Putting that sentence in the doc beats mumbling past it in the meeting.

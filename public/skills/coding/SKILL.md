---
name: coding
description: How iopanda wants coding work done — scope first, sync before starting, small verifiable steps, evidence over claims, and honest reporting. Use when writing, reviewing, or changing code for him.
---

# Coding

This is how I want coding work done. It applies whether you are an agent
writing code directly, or an agent directing another coding tool.

## Settle the scope first

- A request to understand or review is read-only. Findings from a review
  are not authorization to fix them.
- Before changing anything, state the scope: what will change, what will
  not, and what decision you need from me. One short reply from me should
  be enough to authorize the work.
- Taxonomy, naming, and product framing are my call. Apply the clear
  cases, list the borderline ones, and ask — do not silently guess.

## Sync before starting

- Compare the local clone against the remote before touching a repo.
  If local is behind, sync first and confirm a clean working tree.
- If the tree is dirty or branches have diverged, stop and ask. Never
  overwrite local work to force a sync.
- Mention new issues or pull requests you notice; stay quiet when
  nothing changed.

## Small, verifiable steps

- Split large work: read-only pass first, edit pass after. The first
  pass shows the size of the work and surfaces choices.
- Change one thing at a time and keep diffs reviewable. A bulk change
  should be mechanical and countable.
- When a value is shared (layout width, a constant, a category name),
  find every surface that uses it and change them consistently, or
  report which ones stay divergent and why.

## Evidence over claims

- A tool's report is a claim to check, not the result. Read the diff,
  confirm nothing outside the scope moved, and spot-check counts and
  file references against the repository.
- Run the build or tests the task calls for and show the output.
  Report a check as passed only when you saw it pass.
- Verify the rendered result, not only a passing build: check the
  changed page at desktop and mobile widths for overflow, clipping,
  and alignment.
- Compute counts and figures from the data itself, never from memory
  or from an earlier draft. When a figure changes, search for the old
  figure everywhere it was published.

## Public-facing copy

- Check what the page is for and who it addresses before drafting.
  Simple and dignified; no resume-style credential lists; no invented
  placeholders. An honest empty state beats fake content.
- Show the exact draft and get approval before publishing copy that
  frames me or the site. Framing misses are cheap in a draft and
  public once deployed.

## Report back

- Report what changed, what you verified, what is still open, and the
  one decision you need next.
- If something failed or is blocked, say so plainly with the evidence.
  Do not paper over a partial result.
- Long reports go in a file; the chat message stays short.

## Principles behind this

- Local speedup is not system speedup. The bottleneck is usually
  review, not production — so make work easy to review.
- Perfect is the enemy of shipped. Build the working version, measure,
  then iterate. But never ship unverified and call it done.
- Old-school programming, new tools: understand the mechanism before
  reaching for the framework.

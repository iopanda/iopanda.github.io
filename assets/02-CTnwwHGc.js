var e=`---
title: Pi Coding Agent's session tree and context compaction
date: 2026-09-03
category: ai-basics
summary: Analyzes the Pi Coding Agent append-only JSONL session tree, branch and rewind semantics, and context compaction: triggers, cut-point selection, and summary persistence.
tags: [ai-agent, pi-source]
keywords: [append-only session tree, context compaction, cut-point selection, branch summary, dynamic context]
draft: false
---

Pi Coding Agent stores a session as a single-file, append-only JSONL tree. Each input appends a record with a parentId; rewinding moves the leaf pointer, while abandoned branches survive as summaries.

## Append-only format and tree structure

The session store describes itself as \`"Manages conversation sessions as append-only trees stored in JSONL files."\` (session-manager.ts:846). Each line is one entry with four base fields:

\`\`\`ts
// core/session-manager.ts:46-51
export interface SessionEntryBase {
	type: string;
	id: string;
	parentId: string | null;
	timestamp: string;
}
\`\`\`

On append, parentId is the current leaf, \`this.leafId\`, which advances after the write (session-manager.ts:1058-1068). Branching moves the leaf back and appends again; the old subtree remains, and context rebuilds follow the leaf-to-root path.

The first line is a header holding \`{type:"session", version, id, timestamp, cwd, parentSession}\` (session-manager.ts:32-39); the current \`CURRENT_SESSION_VERSION = 3\` (session-manager.ts:30). Older files are read leniently by parseSessionEntries (session-manager.ts:299), which rebuilds the byId and leaf indexes.

Entry types include message, thinking_level_change, model_change, compaction, branch_summary, label, session_info, custom, and custom_message. compaction and branch_summary keep discarded history as summaries; custom and custom_message persist extension data and inject context (session-manager.ts:69-141). A real file has this structure:

\`\`\`text
<fileTimestamp>_<sessionId>.jsonl    # directory ~/.pi/agent/sessions/<encoded cwd>/
├─ header  {"type":"session","version":3,"id":"…","timestamp":"…","cwd":"/repo","parentSession":…}
├─ entry   {"type":"message","id":"m1","parentId":null,"message":{role:"user",…}}
├─ entry   {"type":"compaction","id":"c1","parentId":"m1","summary":"summary of earlier history…",
│          "firstKeptEntryId":"m12","tokensBefore":45123}
├─ entry   {"type":"label","id":"l1","parentId":"m30","targetId":"m30","label":"checkpoint-A"}
├─ entry   {"type":"branch_summary","id":"b1","parentId":"m30","fromId":"m31",
│          "summary":"tried approach X on this branch; it failed because…"}
└─ entry   {"type":"message","id":"m31","parentId":"b1","message":{role:"user",…}}
\`\`\`

On rebuild, only the leaf path is visible; side branches appear as summaries. compaction, branch_summary, and label fold the mainline, fold an abandoned branch, and mark a bookmark; label affects navigation only (session-manager.ts:110-115).

## Branching, rewinding, and bookmarks

AgentSession.navigateTree (agent-session.ts:3105) handles in-tree branch switching. It first collects the abandoned segment from old leaf through the common ancestor to the target (collectEntriesForBranchSummary, branch-summarization.ts:108; call site agent-session.ts:3131-3135). If preservation is warranted, an independent LLM call runs generateBranchSummary (branch-summarization.ts:293; input budget contextWindow − reserveTokens, :313), and branchWithSummary writes a branch_summary entry with \`fromId\` naming the source branch (session-manager.ts:1382-1407).

The leaf then moves: with a summary it lands on the summary entry, otherwise the code calls branch(newLeafId) or resetLeaf (agent-session.ts:3246-3268). The model sees a branchSummary message with \`role: "branchSummary"\` (messages.ts:55-60), wrapped in \`<summary>\` tags using BRANCH_SUMMARY_PREFIX and BRANCH_SUMMARY_SUFFIX (messages.ts:19-24).

A fork differs from an in-tree rewind. forkSessionOrExit (main.ts:342) calls SessionManager.forkFrom to open a new file whose header points at the old file through parentSession, so branches span files while each file remains an independent tree. The inherited mainline is folded into a branchSummary message (createBranchSummaryMessage, messages.ts:100) and enters context with the summary tags.

A label is a real tree entry whose targetId marks an entry. appendLabelChange attaches it after compaction or a branch switch (agent-session.ts:3261, 3273); it affects navigation and display only.

Interactive mode renders the same file as a navigable tree through \`/tree\` (slash-commands.ts:22; interactive-mode.ts:3056). Selecting a target invokes navigateTree to fold the old branch and move the leaf.

## Context rebuild and compaction triggers

buildSessionContext (session-manager.ts:461) first walks from leaf to root along parentId, then passes the path through buildContextEntries (session-manager.ts:418) to handle compactions:

\`\`\`ts
// core/session-manager.ts:436-453
const compactionIdx = path.findIndex((entry) => entry.id === compaction.id);
if (compactionIdx < 0) {
	return path;
}

const contextEntries: SessionEntry[] = [compaction];
let foundFirstKept = false;
for (let i = 0; i < compactionIdx; i++) {
	const entry = path[i];
	if (entry.id === compaction.firstKeptEntryId) {
		foundFirstKept = true;
	}
	if (foundFirstKept) {
		contextEntries.push(entry);
	}
}
contextEntries.push(...path.slice(compactionIdx + 1));
return contextEntries;
\`\`\`

A compaction entry occupies its historical position: messages before it are dropped, and only the clean tail after firstKeptEntryId survives; a newer compaction in that tail is folded recursively. The file deletes nothing; dropping occurs during rebuild. The rebuilt \`sessionContext.messages\` is written into \`agent.state.messages\`, and both automatic compaction (agent-session.ts:2351-2352) and branch switching (agent-session.ts:3277-3278) use this path.

The per-turn post-processing chain calls \`_checkCompaction\` from \`_handlePostAgentRun\` (agent-session.ts:1141, :2125). Skip conditions cover a disabled setting (:2127), an aborted message (:2130), a message older than the latest compaction boundary (:2144-2149), and an overflow check requiring the same model (:2138-2139).

Compaction has three triggers: context overflow; a recoverable length error after truncated output (:2154-2195), where retry depends on whether the message ended normally; and the usage threshold (:2197-2228). A completed overflow compacts without retrying (:2161-2162). An unfinished one removes the last failed assistant message (:2191-2193), compacts, and retries once through \`agent.continue()\` after \`_handlePostAgentRun\` returns true; \`_overflowRecoveryAttempted\` guards against loops (:2189). A second failure reports \`"Context overflow recovery failed after one compact-and-retry attempt"\` (:2165-2185).

Valid usage comes from calculateContextTokens; messages with errors or zero usage are estimated from the last valid usage by estimateContextTokens (compaction.ts:202), using chars/4 for later messages and a constant for images (estimateTokens, :266).

\`\`\`ts
// core/compaction/compaction.ts:132-136, 235-238
export const DEFAULT_COMPACTION_SETTINGS: CompactionSettings = {
	enabled: true,
	reserveTokens: 16384,      // headroom reserved for model output
	keepRecentTokens: 20000,   // recent token budget kept after compaction
};

export function shouldCompact(contextTokens: number, contextWindow: number, settings: CompactionSettings): boolean {
	if (!settings.enabled) return false;
	return contextTokens > contextWindow - settings.reserveTokens;
}
\`\`\`

Two further entry points exist. A prepareNextTurn hook calls \`_compactBeforeNextAssistantResponse\` (agent-session.ts:542-559) with the same test, so a session that was fine last turn cannot overflow at the start of the next. Manual compaction is available through \`/compact\` and extension calls (AgentSession.compact, agent-session.ts:1939; slash-commands.ts:39). Compaction runs asynchronously under an AbortController and accepts no new prompt while in progress.

## Cut-point selection and summary generation

prepareCompaction (compaction.ts:750) first determines the range. If the last entry is already a compaction, it skips (:754-756), so Pi does not allow two idle compactions in a row. Otherwise the range extends from the previous compaction's firstKeptEntryId to the end of the file, and tokensBefore is recorded first (:776).

The actual cut point comes from findCutPoint (:403): walk backward from the newest entry, accumulate estimated tokens, and once keepRecentTokens (20k by default) is reached, cut at the nearest legal point:

\`\`\`ts
let accumulatedTokens = 0;
let cutIndex = cutPoints[0];
for (let i = endIndex - 1; i >= startIndex; i--) {
	const entry = entries[i];
	const messageTokens = sessionEntryToContextMessages(entry)
		.reduce((sum, message) => sum + estimateTokens(message), 0);
	if (messageTokens === 0) continue;
	accumulatedTokens += messageTokens;
	if (accumulatedTokens >= keepRecentTokens) {
		for (const c of cutPoints) {
			if (c >= i) { cutIndex = c; break; }
		}
		break;
	}
}
\`\`\`

Legal cut points are turn boundaries only. isTurnStartEntry (compaction.ts:338) accepts user, bashExecution, custom, branchSummary, and compactionSummary, but not assistant or toolResult; a toolResult never qualifies because it must follow its toolCall (isCutPointMessage, compaction.ts:308-321). If the budget splits a turn (isSplitTurn), the earlier half gets a second independent summary through TURN_PREFIX_SUMMARIZATION_PROMPT (compaction.ts:835-848), telling the kept half what happened at the start; compact() merges the two (compaction.ts:887-947).

The summary is its own LLM call on the same provider, billed separately. The system prompt is SUMMARIZATION_SYSTEM_PROMPT (buildSummarizationContext, compaction.ts:642-653). History is serialized and wrapped in \`<conversation>\` (:686-693), with the previous summary in \`<previous-summary>\` during incremental compaction (:690-692). Output length is capped by a ratio of reserveTokens (:672-675), and the request is validated never to call tools (:719-721); the result also carries readFiles and modifiedFiles (end of compact(), :949-951).

On disk, the summary is appended by appendCompaction as a compaction entry (session-manager.ts:1098-1120): \`type\` is \`compaction\`, \`firstKeptEntryId\` is the kept start, and tokensBefore, usage, and fromHook are also stored. A message with \`role: "compactionSummary"\` is generated to occupy the position of the discarded history; its prefix is defined by COMPACTION_SUMMARY_PREFIX:

\`\`\`ts
// core/messages.ts:11-17
export const COMPACTION_SUMMARY_PREFIX = \`The conversation history before this point was compacted into the following summary:

<summary>
\`;
\`\`\`

When context is rebuilt, the model sees the compactionSummary message plus the most recent roughly twenty thousand tokens. Not a line is removed from the file; old messages simply stop participating in context. Folding happens on the read path, not the write path.

## Dynamic context and extension hooks

The tree handles persistence across turns; each turn's model input is controlled by the extension \`context\` event, which fires before every LLM call and may modify the message list (extensions/types.ts:687-691, registered at :1275). In the classification of 3.10.2.5, this is the attachment point for RAG and long-term memory: inject retrieval results as messages or filter old history by topic.

Injected content persists as a custom_message entry (session-manager.ts:135-141). Its content is converted to a user message during buildSessionContext, details is available only to the extension, and display controls whether the TUI renders it. By contrast, a custom entry is private extension storage that never enters the LLM context (session-manager.ts:94-108 states “Does NOT participate in LLM context”).

Compaction and branch switching have matching hooks. session_before_compact can cancel compaction or replace its output entirely (agent-session.ts:2266-2297), and session_before_tree can cancel a rewind or supply a custom branch summary (agent-session.ts:3160-3187). An extension that wants a structured index instead of prose can take over at either point, with fromHook marking the artifact's origin.

## Design trade-offs and boundaries

The append-only tree lowers branch costs and improves crash resilience. A branch switch moves a pointer and appends one record, with no file copying; a write interrupted midway loses at most the last partial line and cannot damage an existing tree. Physically deleting old messages would break the parentId chain and permanently remove rewind and recovery capability. The cost is continuous file growth: every context rebuild traverses the path and computes the fold, disk usage and reload cost rise with session lifetime, and long-term retention of old content must be evaluated for privacy and compliance.

Keeping all history and filtering on reads prioritizes rewindability over disk savings. That explains why session search and statistics use the independent session-backends/sqlite-node side path instead of replacing the primary store with a database. The key distinction is between the file as the persistent factual record and the model context as a projection rebuilt from the leaf path and compaction rules.
`;export{e as default};
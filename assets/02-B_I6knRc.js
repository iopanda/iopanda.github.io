var e=`---
title: Pi Coding Agent 的会话树与上下文压缩
date: 2026-09-03
category: ai-basics
summary: 分析 Pi Coding Agent 的只追加 JSONL 会话树、分支与回溯语义，以及上下文压缩的触发条件、切点选择与摘要落盘流程。
tags: [ai-agent, pi-source]
keywords: [只追加会话树, 上下文压缩, 切点选择, 分支摘要, 动态上下文]
draft: false
---

Pi Coding Agent 把一次会话保存为单文件、只追加、可分支的 JSONL 树。每次用户输入都会在文件末尾增加一条带 parentId 的记录；回溯通过移动叶子指针完成，被放弃的分支则以摘要形式保留在树中。以下考察该文件如何从一行头部生长为树，上下文如何在读路径上折叠，以及压缩在何时触发、摘要由谁生成。

## 只追加格式与树结构

会话存储的注释直接说明了设计目标：\`"Manages conversation sessions as append-only trees stored in JSONL files."\`（session-manager.ts:846）。文件为 JSONL，每行一个 entry，所有 entry 共享四个基础字段：

\`\`\`ts
// core/session-manager.ts:46-51
export interface SessionEntryBase {
	type: string;
	id: string;
	parentId: string | null;
	timestamp: string;
}
\`\`\`

追加时，parentId 取当前叶子 \`this.leafId\`，落盘后推进叶子（session-manager.ts:1058-1068）。分支操作因此简化为：把 leaf 移回某个较早的 entry，继续 append。旧子树原样留在文件中，没有复制。当前分支是从 leaf 沿 parentId 回溯到根的路径，所有重建上下文的操作都以这条路径为输入。

文件第一行是 header，记录 \`{type:"session", version, id, timestamp, cwd, parentSession}\`（session-manager.ts:32-39），当前 \`CURRENT_SESSION_VERSION = 3\`（session-manager.ts:30）。旧版本文件由 parseSessionEntries（session-manager.ts:299）容错读取，并重建 byId 与 leaf 索引。

entry 类型包括 message、thinking_level_change、model_change、compaction、branch_summary、label、session_info、custom 与 custom_message。其中 compaction 与 branch_summary 把被丢弃的历史以摘要形式留在树上；custom 与 custom_message 是扩展的持久化与上下文注入通道（session-manager.ts:69-141）。

真实文件的结构如下：

\`\`\`text
<fileTimestamp>_<sessionId>.jsonl    # 目录 ~/.pi/agent/sessions/<编码后 cwd>/
├─ header  {"type":"session","version":3,"id":"…","timestamp":"…","cwd":"/repo","parentSession":…}
├─ entry   {"type":"message","id":"m1","parentId":null,"message":{role:"user",…}}
├─ entry   {"type":"message","id":"m2","parentId":"m1","message":{role:"assistant",…}}
├─ entry   {"type":"message","id":"m3","parentId":"m2","message":{role:"toolResult",…}}
├─ entry   {"type":"compaction","id":"c1","parentId":"m3","summary":"此前历史摘要…",
│          "firstKeptEntryId":"m12","tokensBefore":45123}
├─ entry   {"type":"message","id":"m12","parentId":"c1","message":{role:"user",…}}
├─ entry   {"type":"label","id":"l1","parentId":"m30","targetId":"m30","label":"checkpoint-A"}
├─ entry   {"type":"branch_summary","id":"b1","parentId":"m30","fromId":"m31",
│          "summary":"分支里尝试过方案 X，失败原因是…"}
└─ entry   {"type":"message","id":"m31","parentId":"b1","message":{role:"user",…}}
\`\`\`

重建上下文时，只有 leaf 回溯路径上的 entry 可见，旁支由摘要代表。compaction、branch_summary 与 label 这三类非消息 entry 分别承担折叠旧主线、折叠被放弃分支与标记书签的职责，其中 label 只影响导航和展示，不参与 LLM 上下文（session-manager.ts:110-115）。

## 分支、回溯与书签

树内换分支由 AgentSession.navigateTree（agent-session.ts:3105）完成。它先沿“旧 leaf → 共同祖先 → 目标”收集被放弃的片段（collectEntriesForBranchSummary，branch-summarization.ts:108；调用点 agent-session.ts:3131-3135）。若该分支需要留档，默认调用一次独立的 LLM，由 generateBranchSummary（branch-summarization.ts:293，输入预算为 contextWindow − reserveTokens，:313）生成摘要，再经 branchWithSummary 写入 branch_summary entry（session-manager.ts:1382-1407）：其中 \`type\` 为 \`branch_summary\`，\`fromId\` 记录来源支路。

最后移动叶子。有摘要时叶子落在摘要 entry 上，没有摘要时直接调用 branch(newLeafId) 或 resetLeaf（agent-session.ts:3246-3268）。生成的 branchSummary 消息在模型中表现为 \`role: "branchSummary"\` 的特殊消息（messages.ts:55-60），其文本包装在带有 BRANCH_SUMMARY_PREFIX/SUFFIX 的 \`<summary>\` 标签中（messages.ts:19-24）。

fork 与树内回溯不同。fork 经 main.ts:342 的 forkSessionOrExit 调用 SessionManager.forkFrom，打开一个新文件，新 header 的 parentSession 指向旧文件。分支因此跨文件存在，而每个文件内部仍是独立的树。fork 继承的旧主线同样折叠为 branchSummary 消息（messages.ts:100 的 createBranchSummaryMessage），在进入上下文时包裹摘要标签。

label 是真实树 entry，targetId 指向被标记的条目。appendLabelChange 会在压缩或换分支后把 label 挂到摘要或目标条目上（agent-session.ts:3261、3273）。label 只影响导航与展示，不参与 LLM 上下文。

交互模式通过 slash-commands.ts:22 的 /tree 命令把同一份文件渲染为可导航的树，描述为 “Navigate session tree (switch branches)”，交互层在 interactive-mode.ts:3056 拦截该命令。选中目标后调用 navigateTree 完成旧支折叠与叶子移动。

## 上下文重建与压缩触发

buildSessionContext（session-manager.ts:461）先沿 parentId 从 leaf 回溯到根，再由 buildContextEntries（session-manager.ts:418）处理路径上的 compaction：

\`\`\`ts
// core/session-manager.ts:436-453
const compactionIdx = path.findIndex((entry) => entry.id === compaction.id);
if (compactionIdx < 0) {
	return path;
}

const contextEntries: SessionEntry[] = [compaction];   // 压缩点本身（摘要）保留
let foundFirstKept = false;
for (let i = 0; i < compactionIdx; i++) {
	const entry = path[i];
	if (entry.id === compaction.firstKeptEntryId) {
		foundFirstKept = true;
	}
	if (foundFirstKept) {
		contextEntries.push(entry);      // firstKept 之后的老消息才保留
	}
}
contextEntries.push(...path.slice(compactionIdx + 1));   // 压缩点之后原样保留
return contextEntries;
\`\`\`

compaction entry 占住历史位置，其之前的旧消息被丢弃，只保留 firstKeptEntryId 之后的干净尾部；尾部若包含更新的压缩点，则递归再折一层。多次压缩在文件中表现为串接的 compaction entry 链，回溯路径始终完整。丢弃发生在重建上下文这一步，文件本身不删除任何内容。重建产物 \`sessionContext.messages\` 直接写回 \`agent.state.messages\`，自动压缩后（agent-session.ts:2351-2352）与换分支后（agent-session.ts:3277-3278）都走同一条重建路径。

自动检查挂在每回合的后处理链上：agent-session.ts:1141 由 \`_handlePostAgentRun\` 调用 \`_checkCompaction\`（实现在 :2125）。跳过条件包括：设置关闭时直接返回（:2127）；aborted 消息不触发（:2130）；消息早于最近一次压缩边界不触发（:2144-2149），以避免压缩前的旧 usage 立即触发第二次压缩；溢出判断要求模型未变化（:2138-2139），换了更大窗口的模型后旧错误不应再触发。

触发情形有三类。第一类是上下文溢出，第二类是输出被截断但仍可恢复的长度错误（:2154-2195）。两者是否重试取决于消息是否正常结束：正常结束的溢出不重试（:2161-2162）；未结束的先把最后一条失败的 assistant 消息从 agent 状态中移除（:2191-2193），压缩后由 \`_handlePostAgentRun\` 返回 true 触发 \`agent.continue()\` 重试一次，\`_overflowRecoveryAttempted\` 用于防止死循环（:2189）。二次失败即放弃，并报告 \`"Context overflow recovery failed after one compact-and-retry attempt"\`（:2165-2185）。

第三类是阈值触发（:2197-2228）。usage 有效时用 calculateContextTokens 直接计算；出错或零 usage 的消息用 estimateContextTokens 从最后一条有效 usage 起估算（compaction.ts:202），其后的消息按 chars/4 估算，图片按常量估算（estimateTokens，:266）。判据与默认参数如下：

\`\`\`ts
// core/compaction/compaction.ts:132-136、235-238
export const DEFAULT_COMPACTION_SETTINGS: CompactionSettings = {
	enabled: true,
	reserveTokens: 16384,      // 给模型输出的预留
	keepRecentTokens: 20000,   // 压缩后保留的最近 token 预算
};

export function shouldCompact(contextTokens: number, contextWindow: number, settings: CompactionSettings): boolean {
	if (!settings.enabled) return false;
	return contextTokens > contextWindow - settings.reserveTokens;
}
\`\`\`

除上述三类之外还有两条压缩入口。下一轮开始前，prepareNextTurn 钩子接入 \`_compactBeforeNextAssistantResponse\`（agent-session.ts:542-559），使用同一判据，避免上一轮正常而下一轮开头即溢出的情况。手动入口包括 \`/compact\` 与扩展调用（AgentSession.compact，agent-session.ts:1939；slash-commands.ts:39）。压缩全程异步并持有 AbortController，压缩进行中不接受新的 prompt。

## 切点选择与摘要生成

prepareCompaction（compaction.ts:750）先确定范围。若末尾已是 compaction，则直接跳过（:754-756），这说明 Pi 不允许连续两次空转压缩。否则范围从上次压缩的 firstKeptEntryId 延伸到文件尾，并先记录 tokensBefore（:776）。

真正的切点由 findCutPoint（:403）决定：从最新条目往回走，逐条累加估算 token，攒够 keepRecentTokens（默认 20k）后，在最近的合法切点下刀：

\`\`\`ts
// core/compaction/compaction.ts:415-439（节选，注释为原文件注释）
// Walk backwards from newest, accumulating estimated message sizes
let accumulatedTokens = 0;
let cutIndex = cutPoints[0]; // Default: keep from first message (not header)

for (let i = endIndex - 1; i >= startIndex; i--) {
	const entry = entries[i];
	const messageTokens = sessionEntryToContextMessages(entry).reduce(
		(sum, message) => sum + estimateTokens(message),
		0,
	);
	if (messageTokens === 0) continue;
	accumulatedTokens += messageTokens;

	// Check if we've exceeded the budget
	if (accumulatedTokens >= keepRecentTokens) {
		// Find the closest valid cut point at or after this entry
		for (let c = 0; c < cutPoints.length; c++) {
			if (cutPoints[c] >= i) {
				cutIndex = cutPoints[c];
				break;
			}
		}
		break;
	}
}
\`\`\`

合法切点只可能是 turn 边界。isTurnStartEntry（compaction.ts:338）只接受 user、bashExecution、custom、branchSummary 与 compactionSummary 这类回合起点，assistant 与 toolResult 都不算；toolResult 永远不是切点，因为它必须紧跟所属的 toolCall（isCutPointMessage，compaction.ts:308-321）。若预算把某个 turn 拦腰劈开（isSplitTurn），劈开处的前半段会再走一次独立摘要 TURN_PREFIX_SUMMARIZATION_PROMPT（compaction.ts:835-848），为保留的后半段补充“本回合开头发生了什么”，两段摘要最后合并为一个 compaction summary（compact()，compaction.ts:887-947）。

摘要由一次独立的 LLM 调用生成，与主对话使用同一供应商并独立计费。system 使用专用提示词 SUMMARIZATION_SYSTEM_PROMPT（buildSummarizationContext，compaction.ts:642-653）；历史经 serializeConversation 转为纯文本并包进 \`<conversation>\` 标签（:686-693）；增量压缩时，旧摘要以 \`<previous-summary>\` 一并传入（:690-692）；输出上限按 reserveTokens 的比例限制（:672-675），并校验摘要请求不得调用工具（:719-721）。产物除摘要文本外，还会自动附带 readFiles 与 modifiedFiles 文件操作清单（compact() 结尾 :949-951）。

落盘时，摘要经 appendCompaction 写成 compaction entry（session-manager.ts:1098-1120）：\`type\` 为 \`compaction\`，\`firstKeptEntryId\` 为保留起点，另记 tokensBefore、usage 与 fromHook。同时生成 \`role: "compactionSummary"\` 的消息占住被丢弃历史的位置，其前缀由 COMPACTION_SUMMARY_PREFIX 定义：

\`\`\`ts
// core/messages.ts:11-17
export const COMPACTION_SUMMARY_PREFIX = \`The conversation history before this point was compacted into the following summary:

<summary>
\`;
\`\`\`

重建时模型看到的是 compactionSummary 消息加保留的最近约两万 token。文件中的旧消息一行不少，只是不再参与上下文；折叠发生在读路径，而不是写路径。

## 动态上下文与扩展钩子

树与会话文件解决跨轮持久化，而每轮向模型提供什么由扩展的 context 事件决定。该事件在每次 LLM 调用前触发，允许直接修改消息列表（extensions/types.ts:687-691，注册入口位于 on("context")，:1275）。按 3.10.2.5 的分类，这是 RAG 与长期记忆的挂点：扩展可以在每轮把检索结果作为消息注入，也可以按主题把旧历史过滤出上下文，使窗口只保留当前需要的内容。

注入内容的持久化形态是 custom_message entry（session-manager.ts:135-141）：其内容在 buildSessionContext 时转为 user 消息进入上下文，details 只供扩展自己读取，display 控制 TUI 是否渲染。与之相对，custom entry 是纯扩展私有存储，永不进入 LLM 上下文（session-manager.ts:94-108 的注释写明 “Does NOT participate in LLM context”）。三者的分工是：树提供结构，摘要提供压缩后的历史，context 钩子提供对工作消息的实时编辑权。

压缩与换分支也各有对等钩子。session_before_compact 可以取消压缩或整体替换压缩产物（agent-session.ts:2266-2297），session_before_tree 可以取消换路或自定义分支摘要（agent-session.ts:3160-3187）。扩展若希望以结构化索引代替文本摘要，可在这两处接管，产物的 fromHook 字段用于标记其来源。

## 设计取舍与边界

append-only 树的收益在于操作成本的降低与抗崩溃能力。分支只移动指针并追加一条记录，不需要复制文件；写入中断最多丢失最后半行，不会破坏已有树。物理删除旧消息则会打断 parentId 链，使回溯与恢复能力永久丧失。代价是文件持续增长，每次重建上下文都要遍历路径并计算折叠，磁盘占用与重载成本随会话寿命上升，旧内容长期保留也需要从隐私与合规角度评估。

Pi 选择保留全部历史、在读路径过滤，说明其偏好是可回溯性高于磁盘节省。这也解释了会话搜索与统计为何由独立的 session-backends/sqlite-node 旁路承担，而不是把主存储直接换成数据库。理解这套树与压缩机制，关键在于区分两处：文件是持久化的事实记录，模型上下文只是按 leaf 路径与 compaction 规则重建出的投影。
`;export{e as default};
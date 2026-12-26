var e=`---
title: External storage for long-term memory: SQLite, write timing, and a single source of truth
date: 2026-09-03
category: ai-basics
summary: Cross-session memory must reside in durable storage outside the process; SQLite primary keys and upserts keep one profile per learner and support exact reads and deletes.
tags: [ai-agent, memory-retrieval]
keywords: [long-term memory, external storage, SQLite, upsert, single source of truth]
draft: false
---

State held inside a process disappears when the process exits. A conversation memory object can extract key facts into an in-memory dictionary and use them throughout a session, but the dictionary is empty after the process ends: a student who reached chapter 3 on Tuesday has no recoverable progress when returning on Friday. The limitation lies in the storage medium. Information worth retaining across sessions must be written to durable media outside the model and the process. This section implements the notebook-level semantic memory from the requirements table, covering the definition of external storage, read and write timing, storage selection, and idempotent writes, followed by a SQLite long-term memory module.

## External storage and long-term memory

Long-term memory refers to facts that remain stable across sessions, such as a student's level, the chapter reached, and promises not yet fulfilled. The previous section described conversational continuity through message replay and compaction; this section addresses state after the session ends, so that facts exist outside the model, the session object, and even the process.

External storage is storage written to disk or another durable medium. A course tutor can use JSON files, a SQLite database, and a vector store, corresponding to the notebook and library layers: sticky notes are discarded, notebooks are archived, and libraries are searched.

The term "external" can be explained through process and file lifetimes. A conversation memory object also stores data, but that data lives in process memory and is cleared when the process ends. SQLite writes data to a \`.db\` file, and the memory exists as long as the file exists. Cross-session memory depends on the file outliving the process.

| Medium | Write concurrency | Query method | Scale | Course tutor use |
|---|---|---|---|---|
| JSON file | No concurrency control; whole-file overwrite | Load and traverse in memory | Single-learner prototype | Demos and single-machine prototypes |
| SQLite | Database-level locking; WAL allows concurrent readers with one writer | Exact SQL lookup by ID or condition | Single-machine applications | Learner profile and progress |
| Vector store (section 04) | Depends on implementation | Top-k by semantic similarity | Large text volumes | Full course material |

SQLite fits the profile requirements in this section. Python's standard library includes \`sqlite3\`, so no installation is required; the database is a single file, and backup is a file copy; it supports transactions and exact SQL queries; and the project positions it as an embedded SQL database engine with a stable, backwards-compatible file format. A single-process course tutor is well within its intended use. JSON files are simpler when there is one student and the workload is append-and-load, but concurrent writes overwrite each other and queries require hand-written traversal. Vector stores excel at semantic retrieval, while exact updates by ID, transactional consistency, and auditing depend on the implementation and are generally weaker than in a relational database.

A minimal profile table uses the learner ID as the primary key:

\`\`\`sql
CREATE TABLE learners (
    learner_id TEXT PRIMARY KEY,   -- unique learner ID, the key to the profile
    level      TEXT,               -- level: beginner / getting started / advanced
    chapter    TEXT,               -- chapter reached
    notes      TEXT,               -- notes and promises
    updated_at TEXT                -- most recent update time
);
\`\`\`

## Read and write timing

A long-term memory module attaches to the agent loop and performs two kinds of operation, read and write. Reads occur at session start; writes occur when a key fact appears and when the task ends.

| Moment | Trigger | Read or write | Counterexample |
|---|---|---|---|
| Session start | Learner ID known | Read level, chapter, and pending items; place them in the system context | Reassessing the learner every time, wasting a turn |
| During the session | A key fact appears: "beginner", "has studied SQL" | Overwrite the corresponding field by name | Writing only at session end, so a crash loses the fact |
| Task end | Tutoring completes or a promise is made | Write new progress and pending items | Writing progress but not promises, so the next session forgets them |

\`\`\`text
session start → load_progress(learner_id)        ← read: load the profile into context at the start
during session → key fact appears → save_progress(...)   ← write: do not wait for the session to end
task end → final save (progress, promises, conclusions)   ← write: land the results
                        ↕
              SQLite file (outside the process, survives across sessions)
\`\`\`

The timing requires a trade-off. A read at session start is necessary for recognizing a returning student; a synchronous write on every turn increases response latency, so writes are concentrated when a key fact appears and when the task ends. Trusting the model to remember loses early agreements in long conversations; writing every turn produces many disk operations per session.

The division of responsibility with neighboring mechanisms needs to be explicit. Conversation memory optimizes the choice of history within the window budget and presupposes that the session still exists; it does not provide recovery after a restart. Cross-session facts also cannot be handled by replaying everything every turn: the student's next question is unknown, and loading a year of profiles into every request would consume many tokens and dilute attention. Conversation memory provides continuity within a session; long-term memory provides identity and progress across sessions.

## Storage choice, schema, and idempotent writes

The schema is the profile model. The \`learner_id\` primary key guarantees one row per learner; \`updated_at\` records the most recent write for auditing and for judging freshness. The profile must also support deletion and migration, so it should not be designed as an append-only log.

### Idempotent writes and overwrite semantics

When a student says they have already studied SQL, the system needs to overwrite the old value rather than append a new row. The key-fact channel of the previous section overwrites by name; in a database this corresponds to \`INSERT ... ON CONFLICT DO UPDATE\`, or an upsert. Repeated writes for the same ID do not create duplicate rows, and the latest value becomes the only valid state.

Overwritten values are no longer returned as current state. If change history is required, it should be recorded in a separate audit table rather than by keeping multiple versions in the main table.

Deleting a fact is also a single statement:

\`\`\`sql
DELETE FROM learners WHERE learner_id = ?;
\`\`\`

Memory deletion is covered in a later section, but the schema must support deletion from the beginning and must not be append-only.

### Single source of truth

Cross-device synchronization, replicas, and semantic caches in a vector store can create several versions of the same fact. Long-term memory must designate a single source of truth, usually the relational database, with every other copy treated as a rebuildable cache. Deletes, edits, and audits run only against the source of truth; caches may be inconsistent but must be rebuildable. Placing the source of truth in a vector store assigns exact deletion to a medium typically weaker in transactions and key-based operations.

### Schema changes

Adding a field requires migrating existing databases:

\`\`\`sql
ALTER TABLE learners ADD COLUMN last_reviewed_at TEXT;
\`\`\`

Back up the database file before migration and record the schema version in the migration script. SQLite's \`ALTER TABLE\` supports adding columns; complex changes usually require creating a new table, copying the data, and replacing the old table.

## Implementation and verification

The code below implements \`LearnerStore\` with table creation, upsert writes, reads by ID, deletion, and row counting. The script simulates a Tuesday session that writes state, the end of that process, and a Friday session that reads it.

\`\`\`python
# long_term_memory.py —— course-tutor long-term memory: SQLite on disk, survives restarts (Python 3)
import sqlite3

DB_PATH = "assistant_memory.db"

class LearnerStore:
    """Cross-session access to learner profiles: upsert writes, exact reads by learner_id."""

    def __init__(self, db_path=DB_PATH):
        self.conn = sqlite3.connect(db_path)
        self.conn.execute(
            "CREATE TABLE IF NOT EXISTS learners ("
            "learner_id TEXT PRIMARY KEY,"
            "level TEXT,"
            "chapter TEXT,"
            "notes TEXT,"
            "updated_at TEXT)"
        )
        self.conn.commit()

    def save_progress(self, learner_id, level, chapter, notes=""):
        """Write on task end or when a key fact appears; same ID always overwrites, never duplicates."""
        self.conn.execute(
            "INSERT INTO learners(learner_id, level, chapter, notes, updated_at) "
            "VALUES(?, ?, ?, ?, datetime('now')) "
            "ON CONFLICT(learner_id) DO UPDATE SET "
            "level=excluded.level, chapter=excluded.chapter, "
            "notes=excluded.notes, updated_at=excluded.updated_at",
            (learner_id, level, chapter, notes),
        )
        self.conn.commit()

    def load_progress(self, learner_id):
        """Read at session start; None means treat the visitor as a new student."""
        row = self.conn.execute(
            "SELECT level, chapter, notes, updated_at FROM learners "
            "WHERE learner_id = ?",
            (learner_id,),
        ).fetchone()
        if row is None:
            return None
        level, chapter, notes, updated_at = row
        return {"level": level, "chapter": chapter,
                "notes": notes, "updated_at": updated_at}

    def forget(self, learner_id):
        """Delete one profile: the forgetting interface, used by data governance."""
        self.conn.execute("DELETE FROM learners WHERE learner_id = ?", (learner_id,))
        self.conn.commit()

    def count(self):
        return self.conn.execute("SELECT COUNT(*) FROM learners").fetchone()[0]

    def close(self):
        self.conn.close()

def session_tuesday():
    """Tuesday: the task ends and progress lands in external storage."""
    store = LearnerStore()
    store.save_progress(
        "xiaoming", level="零基础", chapter="第 3 章 主键与外键",
        notes="已布置 3 道练习题，承诺明天检查",
    )
    print("Tuesday session: written, rows = %d" % store.count())
    store.close()

def session_friday():
    """Friday: a new process and connection reading the profile at the start; it survived the restart."""
    store = LearnerStore()
    profile = store.load_progress("xiaoming")
    if profile is None:
        print("Friday session: no such student, treating as new")
    else:
        print("Friday session: welcome back! last on %s (level: %s), notes: %s, updated %s"
              % (profile["chapter"], profile["level"],
                 profile["notes"], profile["updated_at"]))
    store.save_progress(
        "xiaoming", level="入门", chapter="第 4 章 索引与事务",
        notes="练习题已批改，5 对 3",
    )
    print("after the level update, rows are still %d (upsert overwrites, no duplicates)" % store.count())
    store.close()

if __name__ == "__main__":
    print("=== simulate: Tuesday session (process 1) ===")
    session_tuesday()
    print("=== simulate: restart, Friday session (process 2) ===")
    session_friday()
\`\`\`

Running the script twice shows that the Friday session reads back Tuesday's chapter and notes; after the level update, \`count()\` remains 1; the command \`sqlite3 assistant_memory.db "SELECT * FROM learners"\` returns the row stored on disk. Each run replays Tuesday's write sequence, so the output remains stable and repeated execution does not increase the row count.

If the upsert is replaced by a bare \`INSERT\`, the second write raises \`sqlite3.IntegrityError: UNIQUE constraint failed\` because \`learner_id\` is a primary key; it does not create a duplicate row. Multiple rows appear only when the table lacks a primary key or unique constraint. This difference shows why the primary key and the upsert together provide idempotent writes.

## Boundaries and troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| \`sqlite3.OperationalError: database is locked\` | Concurrent writes from multiple connections wait longer than the busy timeout (default 5 seconds) | Serialize writes through one writer; enable \`PRAGMA journal_mode=WAL;\` and set \`timeout\` with retries when needed |
| "No such student" after restart | The \`.db\` path is relative and the working directory changed, or the file was deleted | Fix the location with an absolute path or configuration; backup is a file copy |
| The row exists but returns a stale value | A separate memory cache or replica creates a second source of truth | Route all reads and writes through \`LearnerStore\` and remove side caches |
| "Has studied SQL" has no effect | The store is implemented as an append-only log with old and new profiles coexisting | Use a primary-key constraint and upsert so the latest value is a database primitive |
| The profile contains phone numbers or other sensitive data | No field allowlist; everything is written | Minimize memory; PII and deletion procedures are covered in section 06 |
| Deployment fails when a column is added | The old database lacks the new field | Back up first, then migrate with \`ALTER TABLE\` |
| The row count unexpectedly increases | No primary key or unique constraint, and a bare \`INSERT\` runs more than once | Define a primary key or unique constraint and use an upsert |

The boundary is clear: the profile stores learner facts, while course material requires semantic retrieval and belongs to the vector retrieval section. SQLite can store vectors, for example as BLOBs with a hand-written similarity function, but it generally lacks the indexing and performance of a dedicated vector database at large scale. Once long-term memory is live, every write is a commitment about the learner's state, and any overwrite is a decision made on the learner's behalf. Change records for critical fields must be retained for auditing; data governance and forgetting are covered in section 06.

## Key points

- Long-term memory stores facts that remain stable across sessions and must reside in durable media outside the model and the process.
- Conversation memory does not provide recovery after a restart; external storage makes files outlive processes.
- Reads occur at session start, and writes occur when a key fact appears and when the task ends; writing trades latency against the risk of loss.
- A primary-key constraint and upsert keep one row per learner with the latest value; deletion is a single DELETE statement.
- A single source of truth usually lives in a relational database, with other copies as rebuildable caches; a vector store suits semantic retrieval, not exact deletion.
`;export{e as default};
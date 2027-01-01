var e=`---
title: 长期记忆的外部存储：SQLite、写入时机与单一真相源
date: 2026-09-03
category: ai-basics
summary: 跨会话记忆需驻留在进程之外的持久介质；SQLite 的主键与 upsert 让学员档案保持一人一行，支持精确读取与删除。
tags: [ai-agent, memory-retrieval]
keywords: [长期记忆, 外部存储, SQLite, upsert, 单一真相源]
draft: false
---

进程内保存的状态在进程退出后消失。会话记忆对象把关键事实抽进内存字典，本会话内可以随时读取，但进程结束后字典归零：学员周二学到第 3 章，周五回来询问上次进度时，系统无法恢复任何信息。问题出在存储介质。值得跨会话保留的信息必须写入模型与进程之外的持久介质。本节把需求表中的「笔记本级」语义记忆实现出来，讨论外部存储的定义、读写时机、存储选型与幂等写入，并给出基于 SQLite 的长期记忆模块。

## 外部存储与长期记忆

长期记忆（long-term memory）指跨会话稳定的事实，例如学员水平、学到哪一章以及尚未兑现的承诺。前一节已经说明，本会话内的连续性依靠消息重放与压缩；本节处理会话结束之后的状态，使事实存在于模型、会话对象乃至进程之外。

外部存储（external storage）指写入磁盘或其他持久介质的存储。课程助教可能使用 JSON 文件、SQLite 数据库与向量库三类介质，它们分别对应分层模型中的笔记本与图书馆：便签随写随弃，笔记本需要归档，图书馆需要检索。

「外部」的含义可以用进程与文件的生命周期说明。会话记忆对象同样保存数据，但数据位于进程内存，进程结束即清空；SQLite 把数据写入 \`.db\` 文件，文件存在，记忆就存在。跨会话记忆成立的前提是文件比进程存活得更久。

| 介质 | 写入并发 | 查询方式 | 规模 | 课程助教用途 |
|---|---|---|---|---|
| JSON 文件 | 无并发控制，整文件覆写 | 加载后在内存遍历 | 单学员原型 | 演示与单机原型 |
| SQLite | 数据库级锁；WAL 允许并发读与单写者 | SQL 按 ID 或条件精确查询 | 单机应用 | 学员档案与进度 |
| 向量库（04 章） | 取决于实现 | 按语义相似度取 top-k | 大量文本 | 课程资料全文 |

SQLite 适合本章的档案需求。Python 标准库自带 \`sqlite3\`，无需安装；整个数据库是一个文件，备份即复制；支持事务与 SQL 精确查询；官方将其定位为嵌入式 SQL 数据库引擎，并保证数据库文件格式的长期兼容。单进程课程助教使用它已经足够。JSON 文件在只有一名学员、以追加和加载为主的场景中更简单，但并发写会互相覆盖，查询需要手写遍历。向量库擅长语义检索，但按 ID 精确修改、事务一致性与审计能力取决于具体实现，通常弱于关系数据库。

最朴素的档案表可以用学习者 ID 作为主键：

\`\`\`sql
CREATE TABLE learners (
    learner_id TEXT PRIMARY KEY,   -- 学员唯一 ID，档案的键
    level      TEXT,               -- 水平：零基础 / 入门 / 进阶
    chapter    TEXT,               -- 学到哪一章
    notes      TEXT,               -- 备注与承诺
    updated_at TEXT                -- 最近一次更新时间
);
\`\`\`

## 读写时机

长期记忆模块挂在 Agent 主循环上，执行读取和写入两类操作。读取发生在会话开始，写入发生在关键事实出现时与任务结束时。

| 时机 | 触发条件 | 读取或写入 | 反面案例 |
|---|---|---|---|
| 会话开始 | 学员 ID 已知 | 读取水平、章节、待办，拼入 system 上下文 | 每次重新摸底，浪费一轮问答 |
| 会话进行 | 出现关键事实：「零基础」「学过 SQL」 | 同名覆盖对应字段 | 只在会话结束写入，中途崩溃即丢失 |
| 任务结束 | 辅导完成或承诺给出 | 写入新进度与待办 | 只写进度不写承诺，下次开场再次遗忘 |

\`\`\`text
会话开始 → load_progress(learner_id)        ← 读取：开场把档案装入上下文
会话中   → 关键事实出现 → save_progress(...)   ← 写入：不等会话结束
任务结束 → 收尾 save（进度、承诺、结论）          ← 写入：结果落地
                        ↕
              SQLite 文件（进程之外，跨会话存活）
\`\`\`

读写时机的安排需要权衡。会话开始必须读取，否则助教无法识别老学员；会话中途每次写入都同步落盘会增加响应延迟，因此写入应集中在关键事实出现和任务结束时。如果依赖模型自行记住，长对话中的早期约定会丢失；如果每轮都写入，一次会话将产生大量磁盘操作。

长期记忆与相邻机制的分工需要明确。会话记忆优化的是窗口预算内的历史选择，前提是会话仍然存在，它不承担重启后的恢复。跨会话事实也无法通过每轮全量重放解决：学员下次询问的内容无法预知，一年的档案每天全量装入上下文会消耗大量 token 并稀释注意力。会话记忆负责会话内的连续性，长期记忆负责跨会话的身份与进度。

## 存储选型、表结构与幂等写入

表结构就是档案模型。\`learner_id\` 主键保证一名学员一行；\`updated_at\` 记录最近写入时刻，既用于审计，也用于判断档案的新旧。档案还应支持删除与迁移，不能设计成只能追加的日志。

### 幂等写入与覆盖语义

学员表示已经学过 SQL 时，系统需要覆盖旧值，避免追加一行新记录。前一节的关键事实通道使用同名覆盖，在数据库中对应 \`INSERT ... ON CONFLICT DO UPDATE\`，即 upsert。同一 ID 重复写入不会产生重复行，最新值成为唯一有效值。

被覆盖的旧值不会再作为当前状态返回。若需要保留变更历史，应在审计表中单独记录，不让主表保留多个版本。

删除一条事实同样是一条语句：

\`\`\`sql
DELETE FROM learners WHERE learner_id = ?;
\`\`\`

记忆的删除在后续章节展开，但 schema 从一开始就需要支持删除，不能设计成只能追加的结构。

### 单一真相源

跨设备同步、多副本备份与向量库中的语义缓存都可能让同一份信息出现多个版本。长期记忆必须指定唯一真相源，通常为关系数据库，其余副本都是可重建的缓存。删除、修改与审计只对真相源执行；缓存可以不一致，但必须能够从真相源重建。把真相源放在向量库中，等于把精确删除交给事务与按 ID 操作较弱的介质。

### 表结构变更

表结构增加字段时，旧数据库需要进行迁移：

\`\`\`sql
ALTER TABLE learners ADD COLUMN last_reviewed_at TEXT;
\`\`\`

迁移前应备份数据库文件，并在迁移脚本中记录版本。SQLite 的 \`ALTER TABLE\` 支持添加列，复杂变更通常需要新建表、复制数据再替换。

## 实现与验证

以下代码实现 \`LearnerStore\`，提供建表、upsert 写入、按 ID 读取、删除与计数。脚本模拟周二会话写入、进程结束、周五会话读取的过程。

\`\`\`python
# long_term_memory.py —— 课程助教长期记忆模块：SQLite 落盘，重启后仍记得（纯 Python 3）
import sqlite3

DB_PATH = "assistant_memory.db"

class LearnerStore:
    """学员档案的跨会话存取：upsert 写入，按 learner_id 精确读取。"""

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
        """写入时机：任务结束或关键事实出现。同名学员一律覆盖，不产生重复行。"""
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
        """读取时机：会话开始。查不到返回 None，助教按新学员接待。"""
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
        """删除一条档案：记忆的删除接口，数据治理会用到。"""
        self.conn.execute("DELETE FROM learners WHERE learner_id = ?", (learner_id,))
        self.conn.commit()

    def count(self):
        return self.conn.execute("SELECT COUNT(*) FROM learners").fetchone()[0]

    def close(self):
        self.conn.close()

def session_tuesday():
    """周二会话：任务结束，把学员进度写入外部存储。"""
    store = LearnerStore()
    store.save_progress(
        "xiaoming", level="零基础", chapter="第 3 章 主键与外键",
        notes="已布置 3 道练习题，承诺明天检查",
    )
    print("周二会话：写入完成，当前记录数 = %d" % store.count())
    store.close()

def session_friday():
    """周五会话：新进程、新连接，开场读取档案——重启后仍记得。"""
    store = LearnerStore()
    profile = store.load_progress("xiaoming")
    if profile is None:
        print("周五会话：查无此人，按新学员接待")
    else:
        print("周五会话：欢迎回来！上周学到 %s（水平：%s），备注：%s，更新于 %s"
              % (profile["chapter"], profile["level"],
                 profile["notes"], profile["updated_at"]))
    store.save_progress(
        "xiaoming", level="入门", chapter="第 4 章 索引与事务",
        notes="练习题已批改，5 对 3",
    )
    print("水平更新为「入门」后，记录数仍为 %d（upsert 覆盖，无重复行）" % store.count())
    store.close()

if __name__ == "__main__":
    print("=== 模拟：周二会话（进程 1）===")
    session_tuesday()
    print("=== 模拟：进程重启，周五会话（进程 2）===")
    session_friday()
\`\`\`

运行两次可以观察到：周五会话读回周二写入的章节与备注；水平更新为「入门」后，\`count()\` 仍为 1；用 \`sqlite3 assistant_memory.db "SELECT * FROM learners"\` 可以查到真实落盘的记录。每次运行都会重新执行周二的写入序列，因此脚本的输出保持稳定，行数不会因重复执行而增加。

如果把 upsert 改为裸 \`INSERT\`，由于 \`learner_id\` 是主键，第二次写入会触发 \`sqlite3.IntegrityError: UNIQUE constraint failed\`，不会产生重复行。只有在表没有主键或唯一约束时，才会出现多行记录。这一差异说明主键约束与 upsert 共同保证了幂等写入。

## 边界与排错

| 症状 | 原因 | 处理 |
|---|---|---|
| \`sqlite3.OperationalError: database is locked\` | 多连接并发写，等待超过 busy timeout（默认 5 秒） | 单写者串行；必要时启用 \`PRAGMA journal_mode=WAL;\` 并设置 \`timeout\` 与重试 |
| 重启后查无此人 | \`.db\` 路径为相对路径，工作目录变化；或文件被删除 | 使用绝对路径或配置项固定位置；备份即复制文件 |
| 记录存在但读到旧值 | 另有内存缓存或副本，形成双份真相 | 所有读写走 \`LearnerStore\`，删除旁路缓存 |
| 「学过 SQL」未生效 | 实现为只追加日志，新旧档案并存 | 主键约束与 upsert，使最新值成为数据库原语 |
| 档案包含手机号等敏感信息 | 未设置字段白名单，什么都写入 | 记忆最小化；PII 与删除流程见 06 章 |
| 加列时上线失败 | 旧数据库缺少新字段 | 先备份，再用 \`ALTER TABLE\` 迁移 |
| 记录数意外增加 | 缺少主键或唯一约束，裸 \`INSERT\` 重复写入 | 定义主键与唯一约束，使用 upsert |

边界需要明确：本节档案保存的是学员事实，课程资料需要按语义检索，由后续的向量检索章节处理。SQLite 可以存储向量，例如把向量存为 BLOB 并自行计算相似度，但在大规模资料检索的索引与性能上通常不及专用向量库。长期记忆上线后，写入即成为对学员状态的承诺；任何覆盖都属于替学员做出判断，关键字段的变更记录需要留给审计，具体的数据治理与遗忘流程在 06 章展开。

## 要点

- 长期记忆保存跨会话稳定的事实，必须驻留在模型与进程之外的持久介质。
- 会话记忆不承担重启后的恢复；外部存储使文件比进程存活得更久。
- 读取发生在会话开始，写入发生在关键事实出现时与任务结束；写入需要权衡响应延迟与丢失风险。
- 主键约束与 upsert 保证一名学员一行、最新值有效；删除使用单条 DELETE。
- 单一真相源通常放在关系数据库，其余副本作为可重建缓存；向量库适合语义检索，不适合承担精确删除。
`;export{e as default};
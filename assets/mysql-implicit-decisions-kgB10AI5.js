var e=`---
title: MySQL 一直在帮你做决定，只是没告诉你
date: 2026-08-31
category: tech-notes
summary: 梳理MySQL在sql_mode、TIMESTAMP、NOT IN、REPLACE INTO、DDL隐式提交及整型宽度上的非标准行为，揭示其静默决策的排查风险。
tags: [MySQL, 数据库, SQL, 踩坑]
keywords: [sql_mode, 隐式提交, 三值逻辑, TIMESTAMP, REPLACE INTO]
draft: false
---

> 最难定位的 bug，不是让程序崩溃的那种，而是让程序安静地、自信地跑出错误结果的那种。

---

上篇文章聊了 MySQL 在字符集、GROUP BY、隐式类型转换上的非标准行为。但那只是入门款。

MySQL 和 SQL 标准之间的距离，远不止那几个点。更准确的描述是：MySQL 在设计上有一种倾向，倾向于"帮你做决定"——遇到歧义就猜一个，遇到错误就修正一个，遇到冲突就忽略一个。这种倾向在早年让它上手快、报错少，结果好用，赢得了大量用户。

代价是：它悄悄做的那些决定，不一定是你想要的。

---

## SQL_MODE：同一套代码，在不同机器上行为不同

这是所有坑里最底层的那个，很多其他坑本质上都是它的子集。

MySQL 有一个叫 \`sql_mode\` 的变量，它控制 MySQL 对 SQL 的解析和执行行为。问题在于，这个变量的默认值，在不同版本之间差别相当大。

MySQL 5.6 默认的 \`sql_mode\` 几乎是空的，意味着 MySQL 几乎什么都宽容。MySQL 5.7 之后默认值加了一大串：

\`\`\`sql
-- MySQL 5.7+ 的默认 sql_mode
ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,
NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION
\`\`\`

同一套 SQL，在 MySQL 5.6 上能跑，在 MySQL 5.7 上可能直接报错。

这个问题在现实里出现的方式通常是：本地开发环境是 5.7，部署的 RDS 是 5.6 的旧实例，或者 Docker 镜像用了某个社区版本，或者 DBA 为了兼容性把 \`sql_mode\` 手动改过。你以为所有环境都在同一套规则下运行，实际上不是，而且没有任何一行报错提醒你这件事。

SQL 标准里没有 \`sql_mode\` 这个概念。标准定义了行为，不因变量而改变。MySQL 的这个设计提供了灵活性，但也意味着你写下的 SQL，行为是否符合预期，取决于一个你可能从来没有检查过的配置项。

排查这类问题的第一步，是先把 \`sql_mode\` 打印出来，确认它到底是什么。

---

## TIMESTAMP 的两个陷阱

MySQL 存时间有两种类型：\`DATETIME\` 和 \`TIMESTAMP\`。大部分人觉得它们差不多，用哪个都行。

差得不少。

**第一个陷阱：TIMESTAMP 会做时区转换。**

\`TIMESTAMP\` 在写入时会把值转换成 UTC 存储，读取时再转回当前会话的时区。这听起来挺聪明，但带来了一个问题：如果服务器时区发生变化，历史数据"看起来"就变了。

\`\`\`sql
-- 时区是 Asia/Shanghai（UTC+8），写入一条记录
INSERT INTO events (created_at) VALUES ('2024-06-01 12:00:00');

-- 现在把服务器时区改成 UTC
-- 再读取这条记录
SELECT created_at FROM events;
-- 结果：2024-06-01 04:00:00
\`\`\`

同一条数据，时区不同，读出来差了 8 个小时。数据没有损坏，但它展示给你的值变了。

如果你的应用做过迁移，或者数据库有过一次时区变更，而存的是 \`TIMESTAMP\` 类型，历史数据都会跟着偏移。这类问题通常不会立刻暴露，而是在某次对账、某次数据分析的时候才发现——那时候你已经很难追溯根因了。

\`DATETIME\` 不做任何时区转换，存什么取什么。如果你需要时区转换，在应用层做，逻辑清楚，不依赖数据库的隐式行为。

**第二个陷阱：TIMESTAMP 只能存到 2038 年。**

\`TIMESTAMP\` 的底层是 32 位 Unix 时间戳，在 2038-01-19 03:14:07 UTC 会溢出。这不是理论上的边界情况，而是一个已知的、有时间节点的问题。

今天来说，如果你的业务里有合同到期日、保险有效期、远期预约日期，完全有可能超过 2038 年。\`DATETIME\` 可以存到 9999 年，没有这个限制。

两个陷阱合在一起，让 \`TIMESTAMP\` 成了一个用起来顺手、但需要清楚知道边界的类型。知道的人用得好，不知道的人用到出问题。

---

## NOT IN 遇上 NULL，查询悄悄返回空

这是一个经典 SQL 陷阱，但在 MySQL 上因为隐式转换更容易触发。

\`\`\`sql
-- 找出没有下过取消订单的用户
SELECT * FROM users
WHERE id NOT IN (
    SELECT user_id FROM orders WHERE status = 'cancelled'
);
\`\`\`

如果 \`orders\` 表里的 \`user_id\` 列有哪怕一行是 \`NULL\`，这个查询会返回空结果——不是部分结果，是零行。

原因在于 \`NOT IN\` 的展开方式。它等价于：

\`\`\`sql
id != value1 AND id != value2 AND id != NULL
\`\`\`

在 SQL 的三值逻辑里，任何值与 \`NULL\` 做比较，结果都是 \`NULL\`，不是 \`true\` 也不是 \`false\`。\`AND\` 链里出现一个 \`NULL\`，整个条件就变成 \`NULL\`，没有行能满足 \`NULL\` 的条件，结果集就是空的。

查询正常完成，没有报错，没有警告，就是返回了零行。如果你没有专门去验证这个行为，很可能以为结果本来就是这样。

正确的替代写法是 \`NOT EXISTS\`：

\`\`\`sql
SELECT * FROM users u
WHERE NOT EXISTS (
    SELECT 1 FROM orders o
    WHERE o.user_id = u.id AND o.status = 'cancelled'
);
\`\`\`

\`NOT EXISTS\` 对 NULL 的处理符合直觉。这不是性能问题，而是语义问题。

这个行为在 SQL 标准里是有明确定义的，属于三值逻辑的一部分。但很多人把 \`NOT IN\` 当作直觉上的"不在这个集合里"来用，两者的差距，在 \`NULL\` 出现之前永远不会暴露。

---

## 字符串静默截断

在没有开启 \`STRICT_TRANS_TABLES\` 的 MySQL 里，这段代码不会报错：

\`\`\`sql
CREATE TABLE users (name VARCHAR(10));

INSERT INTO users (name) VALUES ('这是一个超过十个字符的名字');
\`\`\`

MySQL 会截断字符串，只存前 10 个字符，然后返回一个 warning，不是 error。应用层收到的是"插入成功"，数据库里存的是残缺的数据。

SQL 标准规定，向列插入超出长度的数据应该报错，而不是静默修改再存入。MySQL 在非严格模式下选择了"宽容"，代价是你对数据完整性失去了一层保障。

MySQL 5.7 和 8.0 的默认 \`sql_mode\` 包含 \`STRICT_TRANS_TABLES\`，会让这个操作变成真正的错误。但如果某台服务器或某个 RDS 实例的 \`sql_mode\` 被人改过，这个截断行为就会悄悄回来，而且没有任何日志记录它发生过。

---

## REPLACE INTO 不是 upsert，是 DELETE + INSERT

当你要实现"存在就更新，不存在就插入"的语义，很多人会用 \`REPLACE INTO\`：

\`\`\`sql
REPLACE INTO users (id, name, email) VALUES (1, 'Alice', 'alice@example.com');
\`\`\`

看起来直观，但 \`REPLACE INTO\` 底层做的是**先 DELETE 再 INSERT**，不是 UPDATE。

这个差异在以下场景里会变得很重要：

**有外键关联时，DELETE 会触发级联删除。**

如果这张表被其他表通过外键引用，而外键设置了 \`ON DELETE CASCADE\`，那么一次 \`REPLACE INTO\` 会把所有引用这条记录的子表数据一并删掉。你以为只是在更新一条用户信息，实际上删掉了这个用户的所有订单、所有日志、所有关联记录。

**AUTO_INCREMENT 计数器会被推高。**

即使你指定了 \`id = 1\`，\`REPLACE INTO\` 也会在内部执行一次 INSERT，AUTO_INCREMENT 的计数器会跟着增加。大量使用 \`REPLACE INTO\` 的表，ID 序列会出现跳跃，而且无法回滚。

**触发器行为不对。**

\`REPLACE INTO\` 触发的是 DELETE 触发器加上 INSERT 触发器，不是 UPDATE 触发器。如果业务逻辑写在触发器里，这个区别会导致逻辑走错分支，没有任何报错提示。

真正的 upsert 语义应该用 \`INSERT ... ON DUPLICATE KEY UPDATE\`：

\`\`\`sql
INSERT INTO users (id, name, email) VALUES (1, 'Alice', 'alice@example.com')
ON DUPLICATE KEY UPDATE name = VALUES(name), email = VALUES(email);
\`\`\`

这才只在冲突时执行更新，不触发 DELETE，不影响外键，不改变触发器语义。

\`REPLACE INTO\` 的命名给人一种"替换内容"的印象，但它的实现方式是"删掉重建"。两者在大部分时候结果一样，在有关联关系的表上差别可以是灾难性的。

---

## DDL 会悄悄提交你的事务

在 PostgreSQL 里，DDL 可以放在事务里，出了问题可以 ROLLBACK：

\`\`\`sql
BEGIN;
ALTER TABLE users ADD COLUMN age INT;
ROLLBACK;  -- ALTER TABLE 被撤销
\`\`\`

在 MySQL 里，事情不是这样的：

\`\`\`sql
BEGIN;
INSERT INTO orders (user_id, amount) VALUES (1, 100);  -- 这条 INSERT 还没提交
ALTER TABLE temp_log ADD COLUMN flag TINYINT(1);       -- 这里触发隐式 COMMIT
-- 此时前面的 INSERT 已经被提交了，回不去了
ROLLBACK;  -- 这个 ROLLBACK 什么都撤销不了
\`\`\`

MySQL 的 DDL 语句（\`CREATE TABLE\`、\`ALTER TABLE\`、\`DROP TABLE\`、\`TRUNCATE TABLE\` 等）在执行前后都会触发一次**隐式 COMMIT**。你的事务在 DDL 执行之前就被提交了，DDL 执行之后又是一个新的事务开始。

这个行为反直觉的地方在于：代码结构上看起来事务还在，实际上早就结束了。

影响最大的场景是数据库迁移脚本。很多工程师会把数据迁移脚本包在一个大事务里，以为出了问题可以整体回滚，但只要脚本里有任何 DDL，这个假设就不成立了。DDL 会把前面的 DML 提交，后面的 ROLLBACK 只能回滚 DDL 之后的操作，之前的改动已经落库。

PostgreSQL 支持事务性 DDL，这是它在做数据库迁移时更安全的原因之一。MySQL 走了另一条路。

---

## INT(11) 里的数字是装饰

这个坑不直接造成数据错误，但长期以来在认知上制造了很多混乱。

\`\`\`sql
CREATE TABLE example (
    small_id INT(3),
    large_id INT(11)
);
\`\`\`

看到这个定义，直觉上会以为 \`INT(3)\` 只能存 3 位数，\`INT(11)\` 可以存更多。

实际上，括号里的数字是**显示宽度（display width）**，跟存储范围完全没有关系。

\`INT(3)\` 和 \`INT(11)\` 的存储范围完全相同：有符号时 -2,147,483,648 到 2,147,483,647，无符号时 0 到 4,294,967,295。括号里的数字只有在配合 \`ZEROFILL\` 属性时才有意义，用于格式化输出（比如把 \`7\` 显示成 \`007\`）。不用 \`ZEROFILL\` 的话，这个数字对任何行为都没有影响。

MySQL 8.0.17 已经废弃了这个语法，未来会移除。但现在有无数存量代码里写着 \`TINYINT(1)\`、\`BIGINT(20)\`，它们产生的误解会继续传递给看这段代码的每一个工程师。

在 PostgreSQL 和大多数其他数据库里，整数类型没有这个括号——因为没有意义。MySQL 走了一条奇怪的路，然后在三十年后发现这是个错误，开始在下一个大版本里悄悄纠正它。

---

这些坑有一个共同特征：MySQL 在遇到它们时从来不报错，甚至不发出警告。它只是默默地做了一个选择，继续往下跑。

这是一种特别难处理的 bug 类型。你要先意识到某个行为可能存在问题，才能开始怀疑它。而在你怀疑它之前，它可能已经运行了很久，产生了一批你现在拿不准是否可信的数据。

用 MySQL 没有什么本质上的问题，它的很多设计选择在特定时代有特定的理由。但了解这些行为，至少能让你在下次对账发现数字对不上的时候，多一个方向可以排查。

---

*如果你觉得这篇文章对你有帮助，欢迎转发点赞收藏。*

*转载请注明出处，谢谢。*
`;export{e as default};
var e=`---
title: 训练数据的来源、许可与合规边界
date: 2026-09-02
category: ai-basics
summary: 区分数据可访问与可训练，讨论版权、开放许可、数据清单与停止条件，并给出可审计语料的登记流程。
tags: [model-pretraining, data-governance]
keywords: [数据许可, 版权, 数据清单, 公共领域, 数据最小化]
draft: false
---

数据可访问是技术状态：页面可打开，文件可下载，爬虫可抓取。数据可训练是法律状态：训练者有权把文本复制进训练集、产生派生模型，并可能再分发训练产物。两者之间隔着版权与许可。

版权保护表达而非思想。新闻报道、小说与论坛回帖都可能存在权利人；公开可见不表示权利被放弃，版权声明与平台条款通常表达相反约束。预训练涉及大规模复制，模型可能记住并逐字复现训练片段；一次使用可能同时触及复制、派生与再分发，无法用“仅阅读”回避授权。

## 可访问性与可训练性

动手前需核对四项信息：数据集自身的许可证、原始内容的版权归属、是否包含个人信息（PII），以及平台条款与所在地或机构的规则。任何一项无法确认，该来源都不应进入训练集。可训练数据与可访问、已授权集合的关系可写成：

$$
\\mathcal{D}_{\\text{train}} \\subseteq \\mathcal{D}_{\\text{accessible}} \\cap \\mathcal{D}_{\\text{licensed}}
$$

自 2023 年以来，训练语料版权诉讼已在多国出现；同一行为在不同司法辖区可能得出不同结论，合理使用（fair use）主要是美国法中的抗辩原则。教学项目不自动豁免，成果公开或再分发时仍需按许可证核验。下载许可不等于训练许可。

## 来源类型与风险分级

不同来源风险结构差异明显，需先分类：

| 来源类型 | 常见风险 | 推荐处理 |
|---|---|---|
| 公共领域文本 | 版本与转录错误；各国判断不同 | 保存来源链接与版本 |
| 明确开放许可证数据集 | 商业、署名、再分发限制 | 阅读 LICENSE 与 dataset card |
| 网页抓取 | 平台条款、版权、个人信息、robots 协议 | 不作为入门项目语料 |
| 企业内部数据 | 隐私、商业机密、访问权限 | 先脱敏并获得书面授权 |

教学实验优先保证可解释与合规，而非数据量。Tiny Shakespeare、Project Gutenberg 的公共领域文本或 Hugging Face 上带明确许可与 dataset card 的小语料均可起步。

## 数据清单的边界

数据清单（data manifest）通常实现为 \`data/manifest.csv\`，记录来源位置、取得时间、授权边界与状态，回答文件来源、下载时间与许可证允许的用途。答案若只存在于聊天记录中，审计时等同于没有答案。

| 字段 | 含义 | 记录理由 |
|---|---|---|
| source_id | 来源短标识 | 稳定引用 |
| url | 来源地址 | 定位出处 |
| downloaded_at | 下载日期 | 锁定版本 |
| license_or_terms | 许可或条款 | 使用边界 |
| allowed_purpose | 允许用途 | 用途区分 |
| contains_pii | 是否含个人信息 | 风险标记 |
| raw_file | 原始文件路径 | 可回溯 |
| reviewer | 核验人 | 责任归属 |

数据清单不是合规证明，也不替代阅读许可证；它固定读取许可时的判断。判断有误时，记录无法消除错误，但错误可被发现和追溯。

## 合规练习样本

在 Hugging Face 上，dataset card 是了解授权信息的主要入口，需核对 license 标签（如 \`apache-2.0\`、\`cc-by-4.0\`）、Intended uses & limitations、数据来源与构建过程及讨论区报告。

本单元以 Project Gutenberg 的 *Alice's Adventures in Wonderland*（编号 11）为技术练习样本。该文本在美国属于公共领域，但版权与数据库权具有地域性；下载前需阅读站点条款并确认所在地、机构与用途允许。无法确认时改用已授权文本。

\`\`\`bash
curl -L https://www.gutenberg.org/files/11/11-0.txt -o data/raw/alice.txt
\`\`\`

Windows PowerShell 的 \`curl\` 有时是别名，失败时改用：

\`\`\`powershell
Invoke-WebRequest 'https://www.gutenberg.org/files/11/11-0.txt' -OutFile 'data/raw/alice.txt'
\`\`\`

下载后立即校验：

\`\`\`bash
python -c "from pathlib import Path; p=Path('data/raw/alice.txt'); print(p.exists(), p.stat().st_size); print(p.read_text(encoding='utf-8')[:80])"
\`\`\`

预期为 \`True\`、大于 10 万的字节数及英文书名开头。若出现 \`<html\`、大小为 0 或网络错误，应先解决来源问题。

随后建立 \`data/manifest.csv\`，一行表头加一行记录，\`downloaded_at\` 填当天日期，\`reviewer\` 填核验人：

\`\`\`csv
source_id,url,downloaded_at,license_or_terms,allowed_purpose,contains_pii,raw_file,reviewer
gutenberg-11,https://www.gutenberg.org/ebooks/11,2026-09-02,Project Gutenberg License,local educational experiment,unknown,data/raw/alice.txt,student
\`\`\`

这里的 \`unknown\` 表示尚未核验，而非没有风险；核验前，该数据不能用于公开产品。

## 停止条件与最小化原则

许可证、组织规则或个人信息风险中只要有一项无法判断，就应停止：不加入训练集，在清单中标记 \`rejected\` 并记录原因。数据最小化原则要求只收集必需数据；数据治理从下载前开始。
`;export{e as default};
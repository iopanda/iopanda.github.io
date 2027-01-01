var e=`---
title: Promptfoo 的组织采用信号：收购、公开披露与证据强度
date: 2026-09-03
category: ai-basics
summary: Promptfoo 公开的具名案例有限；可用的采用证据主要是收购公告、项目文档与官方披露的规模数据，需要区分事实与推断。
tags: [ai-tooling, prompt-management, promptfoo]
keywords: [组织采用, 收购整合, 采用规模, 企业画像, 验证门禁]
draft: false
---

关于「谁在使用 Promptfoo」，可公开查证的回答很短：OpenAI 于 2026 年 3 月宣布同意收购 Promptfoo，项目文档说明其继续开源，官网展示了一组不具名的企业画像。至于这些组织如何具体使用该工具，公开资料没有披露。本节整理可查证的采用信号，并标明每类证据的强度与边界。

## 证据类型与边界

可用证据分为两类，强度不同。第一类点名了具体组织，例如收购公告与项目文档；第二类由 Promptfoo 官方披露采用规模与行业画像，覆盖面广但没有组织名称。

这两类都不构成客户案例。对于未披露实施细节的组织，补写其架构、投入产出或内部流程，属于无依据的推断；官网上的行业头部客户画像只能作为采用信号，不能当作具名案例。明确这一边界后，后续判断才具有可靠性。

## OpenAI 的收购

Promptfoo 的公司更新写明：已同意被 OpenAI 收购，项目将继续开源，团队将继续服务用户与客户。公告同时说明，OpenAI 计划将 Promptfoo 的核心技术整合进模型层与基础设施层，以便尽早发现漏洞。公告将 Promptfoo 解决的问题界定为 AI 安全、评估与合规，以及大型企业环境中行为风险的早期识别。

这次采用的方式是收购而非集成。其代价是外部工具的能力被纳入更大的平台体系，收益是 prompt 测试与安全门禁得以前移到模型与基础设施层。公告还说明，收购完成需满足惯常的交割条件；公开可确认的结论是组织层面的判断：OpenAI 选择收购，并承诺延续开源路线。

## 项目文档与 Anthropic 信号的核查

早期资料中曾出现「README 中列出 Anthropic 为使用者」的说法。核对仓库 README 的主干版本与多个历史版本后，未发现该表述；现行 README 的开头写明「Promptfoo is now part of OpenAI. Promptfoo remains open source and MIT licensed.」，并未列出 Anthropic。该说法因此不作为证据使用。

## 采用规模与行业画像

收购公告给出三个数字：超过 35 万名开发者使用过该工具，每月活跃 13 万，财富 500 强中超过 25% 的团队依赖它。上述数字由公司自行披露，足以说明该工具已进入组织级开发流程，尤其是需要测试 prompt、执行红队评估并把 AI 质量接入企业发布链条的团队。

官网首页展示了另一组信号：Top 5 global retailer、Top 3 U.S. wireless carrier、Top 3 global strategy consultancy、Public legal & tax provider、Top 5 U.S. healthcare company、Top foundation model lab、Top 3 U.K. insurance provider、Global ERP leader、Top 3 travel site。

这些行业具有共同特征：prompt 改动风险高、合规与安全要求严格、验证需要前移到发布之前、人工抽查难以支撑。画像的证据强度低于具名案例，但可以说明目标市场是受监管、重治理的大型企业，而非个人开发者。

## 与 Langfuse 资产层协作的采用形态

另一种常被忽略的采用形态来自 Langfuse 集成文档：Promptfoo 可以直接引用 Langfuse 中按版本或标签管理的 prompt，例如 \`langfuse://prompt@production\`。

该机制解决资产与测试结果分散、生产运行版本不明确、发布标签与验证结果无法对应的问题。Promptfoo 在此担任下游验证层而非资产中心，代价是两套系统协同，收益是 prompt 管理层与测试门禁层被明确分开。

| 组织/信号 | 在 prompt management 中的角色 |
|---|---|
| OpenAI | prompt 验证与安全能力的核心层 |
| 项目文档 | 开源路线与 MIT 许可的延续信号，未列出具体使用者 |
| 35 万开发者 / 25% 财富 500 强 | 广泛采用的规模信号，由公司自行披露 |
| 官网匿名企业画像 | 高责任行业中的 prompt 测试门禁层 |
| Langfuse 标签/版本集成 | 资产层与验证层的协作接口 |

具名案例较少的原因也在于此。测试与安全流程本身敏感，多数企业不会公开内部细节。对这类工具而言，被大量组织用于发布门禁，比拥有更多客户故事更符合其产品性质：它处理的是提示词回归、漏洞扫描与发布阻断，属于内部工程流程而非对外展示材料。
`;export{e as default};
var e=`---
title: Data provenance, licensing and compliance boundaries for training
date: 2026-09-02
category: ai-basics
summary: Distinguishes accessible data from trainable data, covers copyright, open licences, data manifests and stop conditions, and presents an auditable corpus registration workflow.
tags: [model-pretraining, data-governance]
keywords: [data licensing, copyright, data manifest, public domain, data minimisation]
draft: false
---

Accessible data is a technical state: a page opens, a file downloads, a crawler runs. Trainable data is a legal state: the trainer has the right to copy the text into a training set, use it to produce a derived model and possibly redistribute the resulting artefacts. Copyright and licensing separate the two states, and technical convenience does not remove that separation.

Copyright protects expression rather than ideas. News articles, novels and forum posts may each have a rights holder; public visibility does not imply that rights were waived, and copyright notices and platform terms often impose the opposite constraints. Pretraining involves large-scale copying: text is read into memory and compressed into parameters, a model may memorise and reproduce passages verbatim, and weights and outputs are distributed. A single use may touch copying, derivation and redistribution at once, and the claim that the text was merely read does not settle authorisation.

## Accessibility and trainability

Four items require answers before work starts: the dataset's own licence, the copyright status of the underlying content, the presence of personal information (PII), and the platform terms plus local or institutional rules. If any item cannot be confirmed, the source stays out of the training set. The usable training set satisfies:

$$
\\mathcal{D}_{\\text{train}} \\subseteq \\mathcal{D}_{\\text{accessible}} \\cap \\mathcal{D}_{\\text{licensed}}
$$

Accessibility is necessary but not sufficient; the licence must also cover the intended use. Since 2023, lawsuits over training corpora have appeared in several countries, involving text, images and music. The same act can reach different conclusions across jurisdictions, and fair use is mainly a defence under United States law. A teaching project receives no exemption: once outputs are published or redistributed, each licence still has to be checked.

Permission to download and permission to train and redistribute are separate questions. A one-click download from Hugging Face does not make a dataset commercial-safe; the download button confirms network connectivity, not the scope of authorisation.

## Source types and risk tiers

Risk structures differ by source, so classification should precede any decision:

| Source type | Common risk | Recommended handling |
|---|---|---|
| Public domain texts | edition and transcription errors; status varies by country | keep the source link and edition |
| Explicitly open-licensed datasets | commercial, attribution and redistribution limits | read the LICENSE and the dataset card |
| Web scraping | platform terms, copyright, personal data, robots directives | not for a starter project corpus |
| Internal company data | privacy, trade secrets, access permissions | anonymise and obtain written authorisation |

A teaching experiment prioritises explainability and compliance over volume. Tiny Shakespeare, texts confirmed as public domain on Project Gutenberg, and small Hugging Face corpora with a clear licence and dataset card are suitable starting points.

## Boundaries of the data manifest

A data manifest is usually implemented as \`data/manifest.csv\`, recording each source's location, acquisition date, authorisation boundary and current state. It answers three questions that arise weeks later: where the file came from, when it was downloaded, and whether the licence permits the intended use. If the answers live only in a chat log or in memory, an audit treats them as absent.

| Field | Meaning | Reason for recording |
|---|---|---|
| source_id | short source identifier | stable reference from cleaning and training code |
| url | source address | locate the original |
| downloaded_at | download date | data changes; the date pins the version |
| license_or_terms | licence or terms | basis for the usage boundary |
| allowed_purpose | permitted use | separates teaching, research and commercial use |
| contains_pii | personal data present | risk flag |
| raw_file | path to the original | guarantees traceability |
| reviewer | who verified it | records accountability |

A manifest is not proof of compliance and does not replace reading the licence. It freezes the judgement made while reading the licence; when that judgement is wrong, a tidy record cannot remove the error, but the error can at least be found and traced.

## A compliant practice sample

On Hugging Face, the dataset card is the main entry point for authorisation information. Four items need review: the licence tag (for example \`apache-2.0\` or \`cc-by-4.0\`), the intended uses and limitations section, how the data was sourced and built, and whether the discussion area reports copyright or personal-data concerns.

This unit uses *Alice's Adventures in Wonderland* from Project Gutenberg (ebook 11) as a technical practice sample. The text is in the public domain in the United States, but copyright and database rights are territorial; before downloading, the site terms must be read and the location, institution and intended use confirmed as compatible. Where confirmation is impossible, substitute a text with written authorisation; the commands remain unchanged.

\`\`\`bash
curl -L https://www.gutenberg.org/files/11/11-0.txt -o data/raw/alice.txt
\`\`\`

On Windows PowerShell, \`curl\` is sometimes an alias. If it fails, use:

\`\`\`powershell
Invoke-WebRequest 'https://www.gutenberg.org/files/11/11-0.txt' -OutFile 'data/raw/alice.txt'
\`\`\`

Check the result immediately:

\`\`\`bash
python -c "from pathlib import Path; p=Path('data/raw/alice.txt'); print(p.exists(), p.stat().st_size); print(p.read_text(encoding='utf-8')[:80])"
\`\`\`

Expect \`True\`, a byte count above 100,000 and the opening of the English title. If \`<html\`, size zero or a network error appears, resolve the source and network problems before cleaning.

Create \`data/manifest.csv\` by hand with one header row and one record, set \`downloaded_at\` to the current date and put the reviewer in \`reviewer\`:

\`\`\`csv
source_id,url,downloaded_at,license_or_terms,allowed_purpose,contains_pii,raw_file,reviewer
gutenberg-11,https://www.gutenberg.org/ebooks/11,2026-09-02,Project Gutenberg License,local educational experiment,unknown,data/raw/alice.txt,student
\`\`\`

The value \`unknown\` means unverified, not risk-free; until then, the data cannot be used in a public product. The raw file should not be committed to a public repository, nor deleted to conceal its origin.

## Stop conditions and minimisation

If the licence, organisational rules or personal-data risk cannot be resolved, the correct action is to stop. The source is not added to the training set and is marked \`rejected\` in the manifest with a reason. Model quality never justifies bypassing data authorisation, and this constraint continues to apply after the course ends.

The principle of data minimisation requires collecting only what the objective demands. A small, clearly sourced corpus is enough for Mini GPT to learn tokenisation, a falling loss and sampling; enlarging the corpus cannot compensate for faulty training code and only scales up cleaning cost and legal exposure linearly. Data governance begins before download and cannot be supplied by documentation added before launch.
`;export{e as default};
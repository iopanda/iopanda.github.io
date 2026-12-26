var e=`---
title: Data governance and privacy boundaries: data-flow registers, retention periods and log redaction
date: 2026-09-03
category: ai-basics
summary: Passing an evaluation does not make a system deliverable. Each data flow needs a registered source, purpose, retention period and deletion process, and PII must be redacted before entry.
tags: [data-governance, privacy]
keywords: [data governance, personal information, retention period, log redaction, data minimisation]
draft: false
---

A single access-log line carries a name, a phone number and a national ID, and thousands of rows in the same table have the same shape. An evaluation report can confirm that the course assistant meets its capability bar, yet it cannot say why those fields exist, how long they are kept, who may read them, or who answers after a leak. Data governance and privacy rules address exactly these questions: they set boundaries for every data flow in the system and turn those boundaries into executable mechanisms.

## A passing evaluation does not imply a deliverable system

Evaluation covers capability: question-answering accuracy clears the threshold, the judge averages 4.2/5, and the safety ratios on the attack set pass inspection. Once the model sits behind an API, it receives real questions, writes logs and fills caches, and data begins to move. The safety evaluation already produced answers that leaked exam scope, but those were test samples; the same defect in production can expose a real student's information.

Personal data is distributed across several layers. Hand-written fine-tuning examples may contain real names; a request to look up a previous score puts a student ID into the context; access logs record an IP address and a timestamp for every request; model weights may retain traces of the training corpus. Data governance therefore does not police one data category; it assigns a source, purpose, retention period, access scope and deletion method to each flow.

Privacy is the strictest part of that framework, and its object is personally identifiable information (PII): data that points at a person directly or indirectly, including names, student IDs, phone numbers, email addresses, IP addresses and face crops. PIPL uses the term personal information, GDPR uses personal data, and security practice usually says PII; in engineering documents they refer to the same class. A common confusion arises here: replacing a student ID with a random identifier is pseudonymisation and remains regulated, while only anonymisation that cannot be linked back to an individual leaves the scope of that regulation.

The legal texts serve here as a direction for engineering constraints. GDPR requires a lawful basis for processing, purpose limitation and data minimisation, notification of a breach to the supervisory authority within 72 hours, and, in serious cases, fines of up to EUR 20 million or 4% of global annual turnover, whichever is higher. PIPL requires lawfulness, necessity and minimal scope, requires a specific purpose and separate consent for sensitive personal information, and sets fines up to CNY 50 million or 5% of the previous year's turnover, whichever is higher. At the implementation level these requirements reduce to three actions: whether to collect, how much to collect, and how long to retain.

## Four data flows and model memory

Data in the course-assistant system moves through four pipes, each of which needs its own register.

| Data flow | Typical content | PII risk |
|---|---|---|
| Training and fine-tuning data | SFT instruction sets, preference pairs | medium: examples may contain real names |
| Evaluation data and golden sets | hand-written references, attack samples | low to medium: hand-written edge cases |
| User input and retrieval content | student questions, retrieved lecture screenshots | high: student IDs, scores, assignment screenshots |
| Logs and telemetry | IP, timestamp, request and response content | medium to high |

A fifth pipe cannot be removed by deleting logs: model memory. An email address, phone number or private passage that appears frequently in the training corpus can be compressed into the weights and reproduced verbatim at generation time; researchers have extracted training text from GPT-2. Such content is not in the server logs, deleting logs does nothing to the weights, and the only remedy lies before training.

If the register omits any pipe, risk leaves through that gap. Most breach incidents stem less from missing defences than from a data flow that was never registered.

## Six elements of a governance document

Registering six elements for each data flow gives the minimum complete structure of a governance document.

| Element | Question to answer | Example for the assistant service |
|---|---|---|
| Provenance | where the data came from, who supplied it, under what basis | SFT set compiled manually from course material with authorisation |
| Purpose limitation | what it may be used for | fine-tuning and evaluation only, not other products |
| Retention | how long it is kept, when it is deleted automatically | user input 30 days, access logs rotated on a 90-day cycle |
| Access control | who reads, who writes, default deny | training set limited to 3 trainers, production logs to operations only |
| Deletion process | who requests, which workflow, how quickly it completes | handled and acknowledged within 72 hours of a user request |
| Breach response | first action on discovery, who is notified | contain the incident (revoke keys, take the service down), internal report within 24 hours |

The order of the elements matches the order of writing: register the source, then set purpose and retention, then add access, deletion and response rules. Later rules depend on the judgement of what the data is and what it is for; reversing the order produces a document that says little.

Access control needs default denial, on-demand authorisation and an audit trail for every action. Production database access for a CI account, or an intern directly reading a PII-bearing training set, is more common than an external attack; a substantial share of leaks originates inside. Retention also needs to be executable: a training set may be kept as long as the project needs it, since it serves reproducible iteration, while user input and logs require a definite time limit and an automatic cleanup job. Retaining user conversations indefinitely fails under the logic of both legal regimes.

## Three categories of risk and their treatment

A data breach is the most direct risk: data that should not leave does leave, through bulk export of logs, crawling of conversation history after an API key leaks, or an answer that includes content it should not disclose. Mitigations include minimising collection, encrypting data in transit and at rest, redacting logs before storage, and preparing a response plan in advance.

Authorization risk is subtler: people or programs that can reach data exceed what the task requires, as when a CI account connects directly to production, an intern reads a PII-bearing training set, or a model's tool permissions are too broad. Mitigations are least privilege, periodic review and audit logging of sensitive operations.

Re-identification causes the most misjudgement: Netflix once released an "anonymous" ratings dataset, and outside researchers combined it with public IMDb information to identify individual users; postcode, birthday and sex alone can narrow the population to a single person with high probability. Treat the word "anonymous" with suspicion and handle the data as PII when warranted.

## The limits of log redaction

Log redaction is the easiest part of governance to ship and the easiest to get wrong. The following implementation keeps the first 3 and last 4 digits of a phone number, and the first 6 and last 4 characters of a national ID:

\`\`\`python
import re

RULES = [
    (re.compile(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+"), "<EMAIL>"),          # email
    (re.compile(r"(1[3-9]\\d)\\d{4}(\\d{4})"), r"\\1****\\2"),          # phone
    (re.compile(r"(\\d{6})\\d{8}(\\d{3}[\\dXx])"), r"\\1********\\2"),   # national ID
    (re.compile(r"(?:\\d{1,3}\\.){3}\\d{1,3}"), "<IP>"),              # IP address
]

def redact(text: str) -> str:
    for pattern, repl in RULES:
        text = pattern.sub(repl, text)
    return text

if __name__ == "__main__":
    log = "2026-09-02 10:00 张三 13812348000 申请删除记录 ID:110101199001011234"
    print(redact(log))
\`\`\`

The output is \`2026-09-02 10:00 张三 138****8000 申请删除记录 ID:110101********1234\`. The name survives, which is expected: redaction does not perform anonymisation and only reduces exposure.

Three deviations are common. A document of twenty pages without a retention job or periodic permission review constitutes governance on paper only. A regular expression covers only anticipated formats, so nicknames, addresses, licence plates and faces in images pass through; open text also needs keyword lists and periodic manual sampling. Treating redaction as a release form ignores the fact that a public dataset still requires a de-identification assessment.

Returning to the deletion request: a student asks for a conversation from three months ago to be removed, and those turns have already been used to construct SFT data and train the model. The log layer can be deleted directly; the dataset layer requires tracing and removing individual records while recording the batch; the weight layer cannot be deleted and can only be mitigated before training by filtering PII, reducing memorisation through deduplication, applying differential privacy where necessary, and noting in the model card that memorised content cannot be guaranteed to be removed.

This yields the rule that governs the whole process: the earlier the deletion, the easier it is, and the safest data is data never collected. That is what data minimisation means at the engineering level.

## Key points

- Data governance is a system of rules, and privacy rules constrain the personal-information portion; pseudonymisation is not anonymisation.
- The data-flow register must cover training data, evaluation data, user input, logs and model memory.
- The six elements are provenance, purpose, retention, access control, deletion and breach response, each tied to an executable mechanism.
- Redaction reduces risk but does not replace anonymisation; memorised content in weights can only be mitigated before training.
`;export{e as default};
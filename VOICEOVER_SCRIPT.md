# ComplianceGuard — ElevenLabs Voiceover Script (Codegeist 2026 Demo)

- **Target Runtime:** ~3 minutes 35 seconds (well under Devpost's 5-minute limit — punchy, zero filler, executive pace)
- **Recommended ElevenLabs Voice Profile:** Confident, warm, articulate English product-engineer voice (e.g. *Adam*, *Brian*, *Josh*, or *Rachel*; Stability `0.45–0.55`, Similarity Boost `0.75`, Style `0.20`, Speed `1.02–1.05`).
- **Pronunciation Hints (already baked into the script):** `SOC 2` ("sock two"), `HIPAA` ("hippa"), `ISO 13485` ("I-S-O thirteen-four-eighty-five"), `Rovo` ("Row-vo"), `MCP` ("M-C-P").
- **Machine-Readable Segments:** Also saved in `submission-assets/voiceover-scenes.json` so we can synthesize every scene directly via ElevenLabs API and mux with `ffmpeg` automatically.

---

## Scene 1 — Hook & The Problem (0:00 – 0:28)
**Visual:** ComplianceGuard Cover Banner → Transition into Jira Release Readiness Dashboard.

> Hi! I'm Valentin, and this is **ComplianceGuard** — built natively on Atlassian Forge for Codegeist 2026.
>
> In regulated industries like FinTech, Healthcare, and Medical Devices, shipping under SOC 2, HIPAA, or ISO 13485 means spending hours before every release chasing evidence across Jira tickets, Confluence specs, pull requests, and CI logs.
>
> ComplianceGuard eliminates that manual scramble — turning live Atlassian context into an automated pre-ship compliance gate across Jira, Confluence, Rovo Agents, and Atlassian MCP.

---

## Scene 2 — Release Readiness Command Center & Live Analytics (0:28 – 1:05)
**Visual:** Jira Global Page (`ComplianceGuard Dashboard`) — KPI cards, semantic Donut Chart, Control Coverage Bar Chart, Systemic Blockers, switching SOC 2 → HIPAA → ISO 13485 → SOC 2.

> Let's start in the **Release Readiness Command Center** inside Jira.
>
> ComplianceGuard scans live project work items using Jira Cloud's v3 JQL search API and instantly surfaces your release posture: average readiness score, ship verdicts, a live Donut Chart of ready versus blocked items, and a Control Compliance Pass Rate bar chart pinpointing exactly where gaps are clustering.
>
> Teams can switch industry frameworks in one click — from FinTech SOC 2 Type Two, to MedTech HIPAA, to ISO 13485 Design Controls — and see systemic blockers recalculated on the fly.

---

## Scene 3 — Issue Compliance Passport & Auto-Remediation (1:05 – 1:52)
**Visual:** Open Jira Epic `MOBL-2` (*Mobile App Authentication*) → open **ComplianceGuard Passport** panel → highlight auto-detected Confluence specs & Segregation of Duties → click **Auto-Create Linked Remediation Tasks** → show newly linked Jira tasks.

> Now let's drill into a real work item: **Mobile App Authentication**.
>
> Opening the **ComplianceGuard Passport** panel immediately evaluates live Atlassian context. Without a single manual click, ComplianceGuard already detected two linked Confluence requirement specifications and verified Segregation of Duties between the reporter and assignee — while clearly flagging critical missing controls like Security Review and Automated QA Verification.
>
> Need to assign those gaps to the team? One click on **Auto-Create Linked Remediation Tasks** dynamically generates deduplicated Jira tasks for every missing control and links them straight back to the parent issue.

---

## Scene 4 — Live Evidence Recording & Reaching 100% Ship with Confidence (1:52 – 2:32)
**Visual:** **Attach Evidence** tab → submit verified QA & rollback evidence → watch Readiness Score jump live to **100% Ship with Confidence** (green progress bar + green Lozenge + Immutable Audit Evidence Trail + Jira audit comment).

> When an engineer completes verification — either right here in the Jira Passport, or directly from their IDE through our **Atlassian MCP** pre-ship gate — ComplianceGuard records immutable evidence in Forge Key-Value Storage, appends an audit trail comment onto the Jira ticket, and recalculates readiness immediately.
>
> Watch the progress bar climb as verified security, QA, and rollback evidence are logged — flipping the issue straight to **100 percent: Ship with Confidence**, with a full immutable audit trail right below the controls table.

---

## Scene 5 — One-Click Confluence Audit Evidence Packs (2:32 – 3:02)
**Visual:** Click **Generate Confluence Evidence Pack** → open generated Confluence page (Status Macro, Release Context, Control Traceability Matrix, Evidence Trail) → switch to Executive Release Audit Pack in Confluence.

> When auditors ask for proof, there are no spreadsheets to assemble.
>
> One click publishes a formatted **Audit Evidence Pack** directly into Confluence — complete with native status macros, Release Context, a Control Traceability Matrix, and every UI, Rovo, and MCP evidence timestamp.
>
> Release leads can also export an **Executive Release Audit Pack** from the dashboard, summarizing control coverage across the entire project in a single sign-off page.

---

## Scene 6 — Rovo Agent (`ComplianceGuard Auditor`) & Atlassian MCP (`rovo:mcp`) (3:02 – 3:38)
**Visual:** Open **Ask Rovo** → `@ComplianceGuard Auditor Check compliance readiness for issue MOBL-2` → show live Rovo verdict → show **Rovo Agent & MCP Playbook** tab (`https://mcp.atlassian.com/v2/mcp`, tag `cguard`, 6 shared Forge tools) → end card (**Runs on Atlassian**).

> Finally, ComplianceGuard brings compliance directly into AI workflows.
>
> Mention **ComplianceGuard Auditor** in Rovo Chat to audit any ticket, scan a release for blockers, create remediation tasks, or compile Confluence audit packs in plain English.
>
> Under the hood, the exact same six Forge actions are exposed through our **`rovo:mcp`** server via Atlassian's managed Rovo MCP endpoint — so coding agents in Cursor, VS Code, or Claude Code can validate and satisfy compliance before a pull request ever merges.
>
> One hundred percent **Runs on Atlassian** with zero external egress. With ComplianceGuard, regulated teams truly **build with context — and ship with confidence**. Thanks for watching!

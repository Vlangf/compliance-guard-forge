# ComplianceGuard — Codegeist 2026 Devpost Submission Kit

> Ready-to-paste copy for Devpost (`codegeist2026.devpost.com`), judge testing guide, and a tight 4-minute YouTube demo script.

---

## 1. Basic Fields on Devpost

- **Project Name:** `ComplianceGuard — Release Passport & MCP Pre-Ship Gate`
- **Tagline (Short Description):** `Turn live Jira & Confluence context into automated SOC 2, HIPAA & ISO 13485 compliance gates—across Jira UI, Rovo Agents, and IDE MCP tools.`
- **Main Category:** **Apps for Specialized Industries**
- **Bonus Prizes to Select:**
  - **Best Atlassian MCP App** (`rovo:mcp` — 6 tools under Rovo tag `cguard`)
  - **Best Rovo Agents** (`rovo:agent` — `ComplianceGuard Auditor`)
- **Built With:** `atlassian-forge`, `jira`, `confluence`, `rovo`, `rovo-mcp`, `forge-ui-kit`, `forge-kvs`, `nodejs`, `react`

---

## 2. Devpost Project Story (Copy-Paste Markdown)

### Inspiration
Engineering teams in regulated industries—FinTech (**SOC 2 Type II**), Healthcare (**HIPAA**), and Medical Devices / SaMD (**ISO 13485**)—spend days before every release manually hunting across Jira tickets, Confluence specifications, pull requests, and CI logs to answer one simple question: **"Can we ship this with audit confidence?"**

Even worse, developers and AI coding agents in IDEs make code changes without visibility into which compliance controls are still missing on the linked Jira work item. **ComplianceGuard** closes that gap directly inside the Atlassian ecosystem so teams truly **"Build with context. Ship with confidence."**

### What It Does
ComplianceGuard is a **100% Runs-on-Atlassian Forge app** (zero external egress) that transforms live Jira and Confluence context into continuous release compliance across four integrated surfaces:

1. **ComplianceGuard Passport (`jira:issuePanel`)**
   - Switchable regulated-industry frameworks: **FinTech SOC 2 Type II**, **MedTech HIPAA Security Rule**, and **SaMD ISO 13485 Design Controls**.
   - Automatically analyzes live Jira context: linked Confluence specification pages, PR/code remote links, subtasks, comments, attachments, segregation of duties (Owner vs. Reporter), and immutable evidence stored in `@forge/kvs`.
   - Computes a weighted **Compliance Readiness Score (0–100%)** and ship verdict (`Ship with Confidence`, `At Risk — Gaps Found`, or `Blocked for Audit`).
   - **One-Click Remediation:** Automatically spins up linked Jira remediation tasks for every missing control (with deduplication).
   - **Immutable Evidence Recorder:** Logs verified evidence into Forge KVS and posts an audit trail comment directly to the Jira issue.
   - **Confluence Audit Evidence Pack Export:** Publishes an auditor-ready Confluence page with native status macros, Release & Change Context, Control Traceability Matrix, and Evidence Trail.

2. **Release Readiness Command Center (`jira:globalPage`)**
   - Scans projects via Jira Cloud's modern `POST /rest/api/3/search/jql` API.
   - Executive KPI cards (*Average Readiness Score*, *Ready to Ship*, *At Risk*, *Blocked for Audit*) + live UI Kit **DonutChart** (*Ship Verdict Breakdown*) and **HorizontalBarChart** (*Framework Control Pass Rates*).
   - Surfaces **Top Systemic Compliance Blockers** across the release.
   - **One-Click Executive Release Audit Pack:** Compiles a full release sign-off report directly into Confluence summarizing all scanned issues and control coverage.
   - Maintains a live archive of every published Confluence Audit Evidence Pack and includes a built-in **Rovo Agent & MCP Playbook**.

3. **ComplianceGuard Auditor (`rovo:agent`)**
   - Mention `@ComplianceGuard Auditor` anywhere in Jira or Confluence Rovo Chat to audit an issue, scan a full release for SOC 2/HIPAA blockers, log verified evidence, spin up remediation tasks, or publish Confluence Audit Evidence Packs.

4. **Pre-Ship Compliance Gate via Atlassian MCP (`rovo:mcp`)**
   - Exposes **6 Forge actions** as managed Atlassian MCP tools under Rovo discovery tag `cguard` (`https://mcp.atlassian.com/v2/mcp` with OAuth 2.1):
     - `check-issue-compliance`
     - `get-release-readiness`
     - `attach-compliance-evidence`
     - `create-remediation-tasks`
     - `generate-evidence-pack`
     - `generate-release-audit-pack`
   - Coding agents in **Cursor, VS Code, Claude Code, or Windsurf** can verify a ticket's compliance before merge, push CI/test results straight into Jira + Forge KVS, and watch the Readiness Score jump to **100% Ship with Confidence** in real time.

### How We Built It
- **Platform:** Atlassian Forge (`nodejs26.x` ARM64 runtime), eligible for **Runs on Atlassian** (zero external egress, minimal OAuth 2.0 scopes).
- **Frontend:** Native Forge UI Kit (`@forge/react` v12) using `DonutChart`, `HorizontalBarChart`, `DynamicTable`, `ProgressBar`, `Lozenge`, `SectionMessage`, `Tabs`, `CodeBlock`, and Atlassian Design System tokens (`xcss`).
- **Backend & Storage:** Modular compliance evaluation engine (`src/compliance/frameworks.js`, `src/compliance/engine.js`) backed by `@forge/kvs`, Jira REST API v3 (`POST /rest/api/3/search/jql`, issue remote links, comments, issue creation & links), and Confluence REST API v2 (`POST /wiki/api/v2/pages`).
- **Unified AI Layer:** A single set of 6 typed Forge `action` modules (`src/rovo-actions.js`) powers both `rovo:agent` and `rovo:mcp` with full user-scoped authorization (`.asUser()`).

### Challenges We Ran Into
- **Jira Cloud Bounded JQL Enforcement:** Calling `POST /rest/api/3/search/jql` across all projects without a time restriction returned `400 Unbounded JQL queries are not allowed`. We solved this by scoping cross-project scans with a bounded rolling window (`updated >= -730d ORDER BY updated DESC`) while keeping single-project scans exact.
- **Cross-Project Remediation Compatibility:** Different Jira projects (Epics vs. Stories, Team-managed vs. Company-managed) have different subtask restrictions. Our remediation engine dynamically inspects project issue types, creates standard linked `Task` records with `Relates` links, and deduplicates via Forge KVS.
- **Unified State Across 4 Surfaces:** Ensuring Jira UI, Rovo Chat, Confluence Packs, and IDE MCP clients always see consistent audit evidence required designing a shared KVS schema (`cg:issue:<KEY>`, `cg:proj:<KEY>:fw`, `cg:packs:GLOBAL`).

### Accomplishments We're Proud Of
- Zero-egress **Runs on Atlassian** architecture passing `forge lint` with 0 issues.
- Seamless end-to-end compliance loop: from IDE MCP check → Jira Passport → Rovo Agent audit → formatted Confluence Audit Evidence Pack.
- Industry-ready presets for FinTech (**SOC 2**), Healthcare (**HIPAA**), and Medical Devices (**ISO 13485**).

### What's Next for ComplianceGuard
- Native **Bitbucket Merge Check** (`bitbucket:mergeCheck`) to block PR merges automatically when critical compliance controls are missing.
- **Teamwork Graph** enrichment to pull upstream Architecture Decision Records (ADRs) and Jira Service Management incident history automatically.
- Custom framework builder allowing compliance officers to author proprietary internal control checklists.

---

## 3. Judge Testing Instructions (Paste into Devpost "Testing Instructions")

1. **Install ComplianceGuard** onto your Jira + Confluence Cloud site using the provided Forge installation link (install into both **Jira** and **Confluence** so Confluence Evidence Pack export is authorized).
2. **Open the Release Readiness Command Center:** In Jira, go to **Apps → ComplianceGuard Dashboard**.
   - View live KPIs, the **Release Ship Verdict Breakdown** Donut Chart, **Control Compliance Pass Rate** Bar Chart, and **Top Systemic Compliance Blockers**.
   - Switch between **SOC 2 Type II**, **HIPAA Security Rule**, and **ISO 13485** profiles.
   - Click **Export Release Audit Pack** to generate an Executive Release Sign-Off page in Confluence.
3. **Inspect Any Jira Issue:** Open any issue (ideally one with a linked Confluence spec) → click the **Apps** icon next to the title → select **ComplianceGuard Passport**.
   - Review the automatically extracted context signals and Readiness Score.
   - Click **Auto-Create Linked Remediation Tasks** to generate linked Jira tasks for missing controls.
   - Open the **Attach Evidence** tab, record test or security proof, and watch the Readiness Score update live (plus inspect the audit comment added to the issue).
   - Open the **Audit Pack & MCP Gate** tab and click **Generate Confluence Evidence Pack** to publish a formatted Traceability Matrix page in Confluence.
4. **Test the Rovo Agent:** Click **Ask Rovo** → mention `@ComplianceGuard Auditor` and ask:
   `Check compliance readiness for issue <YOUR-ISSUE-KEY>`
5. **Test Atlassian MCP (`rovo:mcp`):** Connect any MCP-compatible IDE (VS Code, Cursor, Claude Code) to `https://mcp.atlassian.com/v2/mcp` (OAuth 2.1) and invoke `cguard` tools (`check-issue-compliance`, `attach-compliance-evidence`, `create-remediation-tasks`, `generate-evidence-pack`).

---

## 4. 4-Minute YouTube Demo Script (Target: 3:45–4:15)

| Time | Screen / Visual | Spoken Script (Voiceover) |
|---|---|---|
| **0:00–0:25** | Title slide / Jira Dashboard open | *"Hi! I'm Valentin, and this is **ComplianceGuard** — built on Atlassian Forge for Codegeist 2026. In regulated industries like FinTech and MedTech, shipping software under SOC 2, HIPAA, or ISO 13485 means hours of manual evidence hunting across Jira, Confluence, and CI logs. ComplianceGuard turns live Atlassian context into an automated pre-ship compliance gate — across Jira, Confluence, Rovo Agents, and Atlassian MCP."* |
| **0:25–1:05** | **ComplianceGuard Dashboard** (`jira:globalPage`) — hover KPIs, DonutChart, HorizontalBarChart, switch SOC 2 → HIPAA → SOC 2 | *"Here is our Release Readiness Command Center right inside Jira. It scans live project issues using Jira's v3 JQL search API, computes executive KPIs, visualizes ship readiness with native UI Kit charts, and highlights systemic compliance blockers across the release. Teams can switch between FinTech SOC 2, MedTech HIPAA, and ISO 13485 profiles in one click."* |
| **1:05–1:55** | Open real Jira issue **`MOBL-2`** (*Mobile App Authentication*) → show **ComplianceGuard Passport** panel → click **Auto-Create Linked Remediation Tasks** | *"Let's inspect a real epic: Mobile App Authentication. ComplianceGuard Passport automatically reads live context—it already detected 2 linked Confluence specifications and segregation of duties between reporter and assignee, while flagging critical gaps like Security Review and QA Verification. With one click, we can auto-create linked Jira remediation tasks for every remaining gap."* |
| **1:55–2:40** | **Attach Evidence** tab (or **IDE / MCP Gate** tab) → submit verified QA/security evidence → show Score jumping live + Jira audit comment | *"When an engineer finishes verification—either here in Jira UI or straight from their IDE via our **Atlassian MCP (`rovo:mcp`)** tools under `mcp.atlassian.com/v2/mcp`—ComplianceGuard stores immutable evidence in Forge KVS, posts an audit comment to the ticket, and updates the Readiness Score in real time."* |
| **2:40–3:15** | Click **Generate Confluence Evidence Pack** → open newly created Confluence page (show green/yellow Status Macro, Traceability Matrix, Evidence Trail) → show **Export Release Audit Pack** on Dashboard | *"Need auditor-ready documentation? One click publishes a formatted **Audit Evidence Pack** straight to Confluence—complete with native status macros, Release Context, a Control Traceability Matrix, and the full UI/Rovo/MCP evidence trail. Leads can also export an Executive Release Sign-Off Pack for the entire project."* |
| **3:15–3:50** | Open **Ask Rovo** → `@ComplianceGuard Auditor Check compliance readiness for issue MOBL-2` → show live Rovo Agent verdict + MCP Playbook tab | *"Finally, our **Rovo Agent — ComplianceGuard Auditor** — shares the exact same 6 Forge actions exposed by our `rovo:mcp` server. Anyone can ask Rovo in plain English to audit a ticket, scan a release, create remediation tasks, or generate Confluence packs."* |
| **3:50–4:10** | Show **Runs on Atlassian** / summary slide | *"ComplianceGuard runs 100% natively on Atlassian Forge with zero external egress, helping regulated teams build with context and ship with confidence. Thanks for watching!"* |

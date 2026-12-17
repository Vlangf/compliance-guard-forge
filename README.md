<p align="center">
  <img src="submission-assets/cover-banner.png" alt="ComplianceGuard — Build with Context. Ship with Confidence." width="100%" />
</p>

<h1 align="center">ComplianceGuard — Release Compliance Passport &amp; MCP Pre-Ship Gate</h1>

<p align="center">
  <strong>Built natively on Atlassian Forge (<code>nodejs26.x</code> ARM64 • Runs on Atlassian • Zero External Egress) for Codegeist 2026</strong>
</p>

<p align="center">
  <em>Main Track: Apps for Specialized Industries (FinTech SOC 2 • MedTech HIPAA • SaMD ISO 13485)</em><br/>
  <em>Bonus Tracks: Best Atlassian MCP App (<code>rovo:mcp</code>) &amp; Best Rovo Agents (<code>rovo:agent</code>)</em>
</p>

---

## Why ComplianceGuard?

Regulated engineering teams in **FinTech (SOC 2 Type II)**, **Healthcare (HIPAA)**, and **Medical Devices / SaMD (ISO 13485)** lose hours before every release hunting through Jira tickets, Confluence specs, pull requests, and CI logs to assemble audit proof. Meanwhile, AI coding agents in IDEs modify code without knowing which compliance controls are still open on the linked Jira work item.

**ComplianceGuard** turns live Atlassian context into an automated, continuous pre-ship compliance gate across **Jira**, **Confluence**, **Rovo Agents**, and **Atlassian MCP**.

## Architecture (100% Runs on Atlassian)

<p align="center">
  <img src="submission-assets/architecture.png" alt="ComplianceGuard Architecture" width="100%" />
</p>

## Product Showcase

### 1. Release Readiness Command Center (`jira:globalPage`)
Scans live Jira issues via `POST /rest/api/3/search/jql`, surfaces executive KPIs, semantic **DonutChart** ship verdicts, **HorizontalBarChart** control pass rates, systemic blockers, and one-click **Executive Release Audit Pack** export to Confluence.

<p align="center">
  <img src="submission-assets/screenshots/01-dashboard-analytics.png" alt="ComplianceGuard Dashboard" width="100%" />
</p>

### 2. ComplianceGuard Passport (`jira:issuePanel`) &amp; Auto-Remediation
Automatically extracts live Confluence specifications, PR/code links, and Segregation of Duties—then lets teams auto-create deduplicated linked Jira remediation tasks, record immutable audit evidence in `@forge/kvs`, and reach **100% Ship with Confidence**.

<p align="center">
  <img src="submission-assets/screenshots/03-issue-passport-gaps.png" alt="ComplianceGuard Passport with Gaps & Remediation Tasks" width="49%" />
  <img src="submission-assets/screenshots/04-issue-passport-100-ready.png" alt="ComplianceGuard Passport at 100% Ship with Confidence" width="49%" />
</p>

### 3. Live Rovo Agent (`@ComplianceGuard Auditor`) &amp; Atlassian MCP (`rovo:mcp`)
A single set of **6 shared Forge actions** (`src/rovo-actions.js`) powers both `@ComplianceGuard Auditor` in Rovo Chat and IDE coding agents via Atlassian's managed Rovo MCP Server (`https://mcp.atlassian.com/v2/mcp`, discovery tag `cguard`):

| Tool / Action Key | Verb | Purpose |
|---|---|---|
| `check-issue-compliance` | `GET` | Evaluates live Jira + Confluence + KVS context against SOC 2 / HIPAA / ISO 13485 |
| `get-release-readiness` | `GET` | Scans project release blockers, average score, and per-control pass rates |
| `attach-compliance-evidence` | `CREATE` | Stores immutable audit proof in `@forge/kvs`, posts Jira comment, recalculates score |
| `create-remediation-tasks` | `CREATE` | Spins up deduplicated linked Jira tasks for every missing compliance control |
| `generate-evidence-pack` | `CREATE` | Publishes a formatted single-issue Audit Evidence Pack in Confluence |
| `generate-release-audit-pack` | `CREATE` | Publishes an Executive Release Sign-Off Pack in Confluence |

<p align="center">
  <img src="submission-assets/screenshots/07-rovo-agent-live.png" alt="Live Rovo Agent Compliance Audit" width="100%" />
</p>

### 4. One-Click Confluence Audit Evidence Packs
Publishes auditor-ready Confluence pages with native status macros, Release Context, Control Traceability Matrix, and UI/Rovo/MCP evidence timestamps.

<p align="center">
  <img src="submission-assets/screenshots/05-confluence-audit-pack-100.png" alt="100% Ready Confluence Audit Evidence Pack" width="49%" />
  <img src="submission-assets/screenshots/06-confluence-executive-pack.png" alt="Executive Release Audit Pack in Confluence" width="49%" />
</p>

---

## Repository Structure

```text
compliance-guard/
├── manifest.yml                         # Forge manifest (Jira UI Kit, Rovo Agent, rovo:mcp, 6 actions)
├── src/
│   ├── compliance/
│   │   ├── frameworks.js                # SOC 2 Type II, HIPAA Security Rule, ISO 13485 controls
│   │   └── engine.js                    # Context engine, KVS audit store, remediation & Confluence packs
│   ├── rovo-actions.js                  # 6 unified handlers for rovo:agent & rovo:mcp
│   ├── resolvers/                       # Jira Global Page & Issue Panel resolvers
│   └── frontend/main-ui-kit/            # Native @forge/react v12 UI Kit components & charts
├── scripts/build-demo-video.mjs         # Automated 1080p FFmpeg + ElevenLabs demo video builder
├── submission-assets/                   # Logo, cover banner, architecture diagram, HD screenshots
├── DEVPOST_SUBMISSION.md                # Full Devpost write-up & judge testing guide
└── VOICEOVER_SCRIPT.md                  # ElevenLabs-ready narration script
```

## Quick Start (Atlassian Forge)

```bash
npm install
forge lint
forge deploy --non-interactive -e development
forge install --non-interactive --site <your-site>.atlassian.net --product jira -e development
forge install --non-interactive --site <your-site>.atlassian.net --product confluence -e development
```

## License

[MIT](LICENSE)

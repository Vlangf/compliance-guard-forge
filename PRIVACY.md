# Privacy Policy — ComplianceGuard

**Effective Date:** December 17, 2026

ComplianceGuard is a 100% **Runs on Atlassian** Forge application with **zero external egress**.

## Data Processing & Storage
- ComplianceGuard operates exclusively within Atlassian Cloud's Forge serverless infrastructure.
- All compliance assessments, framework preferences (`SOC2`, `HIPAA`, `ISO13485`), evidence summaries, and references to generated Confluence Audit Evidence Packs are stored solely in Atlassian-hosted Forge Key-Value Storage (`@forge/kvs`) scoped to your Atlassian site.
- ComplianceGuard does **not** transmit, export, log, or sell any Jira, Confluence, or user data to third-party servers outside Atlassian Cloud.
- ComplianceGuard does **not** store personal data outside Atlassian's native product records.

## Permissions & Security
- Requests only the minimal OAuth 2.0 scopes required to evaluate Jira issues, create linked remediation tasks, record audit comments, and publish Confluence Audit Evidence Packs (`read:jira-work`, `write:jira-work`, `read:space:confluence`, `read:page:confluence`, `write:page:confluence`, `storage:app`).
- Uninstalling ComplianceGuard from your Atlassian site immediately revokes all app permissions.

## Contact
For privacy inquiries or support, please open an issue at:
https://github.com/Vlangf/compliance-guard-forge/issues

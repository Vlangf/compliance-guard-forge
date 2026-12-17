/**
 * Compliance frameworks tailored for specialized regulated industries
 * (FinTech SOC 2 Type II, MedTech HIPAA, MedTech ISO 13485 Design Controls).
 *
 * Each framework defines weighted controls that ComplianceGuard evaluates
 * against live Atlassian context (Jira issue metadata, linked Confluence specs,
 * remote PR/design links, comments, subtasks, and KVS-stored audit evidence
 * attached via Jira UI, Rovo Agent, or IDE MCP tools).
 */

export const FRAMEWORKS = {
  SOC2: {
    id: 'SOC2',
    name: 'SOC 2 Type II',
    industry: 'FinTech & SaaS',
    shortLabel: 'FinTech • SOC 2',
    description:
      'AICPA Trust Services Criteria focused on change management (CC8.1), logical security review, segregation of duties, and traceable audit evidence.',
    controls: [
      {
        id: 'spec_traceability',
        code: 'CC8.1-SPEC',
        title: 'Traceable Specification / Design Doc',
        description:
          'Requirement or architecture specification is linked (Confluence page or external design document) or documented in detail.',
        weight: 20,
        severity: 'critical',
        remediation:
          'Link a Confluence specification page or attach a specification URL via Jira UI or MCP attach_compliance_evidence.'
      },
      {
        id: 'security_review',
        code: 'CC6.1-SEC',
        title: 'Security & Risk Review',
        description:
          'Security impact, threat model, or risk assessment has been reviewed (label, security comment, or verified evidence).',
        weight: 20,
        severity: 'critical',
        remediation:
          'Add a security review note/label (e.g., security-reviewed) or record security sign-off evidence.'
      },
      {
        id: 'test_evidence',
        code: 'CC8.1-QA',
        title: 'Automated Test & QA Verification',
        description:
          'Unit/integration tests, CI run summary, or QA sign-off evidence is attached before shipping.',
        weight: 20,
        severity: 'critical',
        remediation:
          'Attach CI/test results from your IDE using the MCP tool attach_compliance_evidence or upload QA evidence.'
      },
      {
        id: 'peer_approval',
        code: 'CC8.1-SOD',
        title: 'Segregation of Duties / Peer Approval',
        description:
          'Independent reviewer distinct from the author (or explicit peer/PR approval evidence) has approved the change.',
        weight: 15,
        severity: 'high',
        remediation:
          'Ensure a separate assignee/reporter or attach a peer review / PR approval record.'
      },
      {
        id: 'rollback_plan',
        code: 'A1.2-ROLLBACK',
        title: 'Rollback & Recovery Plan',
        description:
          'Clear rollback, feature-flag, or recovery procedure is documented in the issue or attached evidence.',
        weight: 15,
        severity: 'high',
        remediation:
          'Document rollback/revert steps in the issue description, comment, or attach rollback plan evidence.'
      },
      {
        id: 'change_ticket_hygiene',
        code: 'CC8.1-META',
        title: 'Change Metadata & Ownership',
        description:
          'Issue has a clear assignee, priority, and substantive description for audit traceability.',
        weight: 10,
        severity: 'medium',
        remediation:
          'Assign an owner and ensure the issue description clearly summarizes scope and impact.'
      }
    ]
  },

  HIPAA: {
    id: 'HIPAA',
    name: 'HIPAA Security Rule',
    industry: 'Healthcare & MedTech',
    shortLabel: 'MedTech • HIPAA',
    description:
      '45 CFR Part 164 safeguards covering ePHI access controls, risk analysis, audit controls, verification testing, and breach/rollback contingency.',
    controls: [
      {
        id: 'spec_traceability',
        code: '164.312(a)-SPEC',
        title: 'ePHI Scope & Access Control Spec',
        description:
          'Linked Confluence specification or technical doc detailing whether ePHI is touched and how access is restricted.',
        weight: 20,
        severity: 'critical',
        remediation:
          'Link a Confluence ePHI/access specification or attach specification evidence.'
      },
      {
        id: 'security_review',
        code: '164.308(a)-RISK',
        title: 'Security & Privacy Risk Assessment',
        description:
          'Privacy/Security Officer assessment confirming encryption, audit logging, and minimum-necessary ePHI handling.',
        weight: 25,
        severity: 'critical',
        remediation:
          'Record a privacy/security risk review in comments, labels (hipaa-reviewed), or attach evidence.'
      },
      {
        id: 'test_evidence',
        code: '164.308(a)-VER',
        title: 'Verification & Audit-Log Test Evidence',
        description:
          'Evidence that access controls, encryption, and audit logs were tested prior to production release.',
        weight: 20,
        severity: 'critical',
        remediation:
          'Submit test execution results from CI/IDE via MCP attach_compliance_evidence or Jira UI.'
      },
      {
        id: 'peer_approval',
        code: '164.312(b)-SIGN',
        title: 'Dual Sign-Off & Change Authorization',
        description:
          'Independent review and release authorization separate from the implementer.',
        weight: 15,
        severity: 'high',
        remediation:
          'Record independent reviewer approval or link an approved pull request.'
      },
      {
        id: 'rollback_plan',
        code: '164.308(a)-CONT',
        title: 'Contingency & Rollback Procedure',
        description:
          'Documented emergency rollback and clinical downtime / data recovery plan.',
        weight: 10,
        severity: 'high',
        remediation:
          'Add rollback and downtime contingency steps to the ticket or attach contingency evidence.'
      },
      {
        id: 'change_ticket_hygiene',
        code: '164.316(b)-DOC',
        title: 'Accountable Owner & Documentation',
        description:
          'Accountable owner assigned and change rationale clearly recorded for 6-year retention.',
        weight: 10,
        severity: 'medium',
        remediation:
          'Assign an owner and ensure complete issue description for audit retention.'
      }
    ]
  },

  ISO13485: {
    id: 'ISO13485',
    name: 'ISO 13485 Design Controls',
    industry: 'Medical Devices & SaMD',
    shortLabel: 'SaMD • ISO 13485',
    description:
      'Design & development controls for Software as a Medical Device (SaMD): Design Inputs, ISO 14971 risk analysis, V&V evidence, and Change Control Board sign-off.',
    controls: [
      {
        id: 'spec_traceability',
        code: '7.3.3-INPUT',
        title: 'Design Input Traceability',
        description:
          'Linked Confluence Design Input / SRS specification tracing user needs to engineering work.',
        weight: 20,
        severity: 'critical',
        remediation:
          'Link the Confluence Design Input / SRS page or attach traceable specification evidence.'
      },
      {
        id: 'security_review',
        code: 'ISO14971-RISK',
        title: 'Hazard & Risk Analysis (ISO 14971)',
        description:
          'Clinical safety and cybersecurity hazard evaluation recorded with risk mitigations.',
        weight: 20,
        severity: 'critical',
        remediation:
          'Add ISO 14971 risk analysis note/label (risk-assessed) or attach hazard review evidence.'
      },
      {
        id: 'test_evidence',
        code: '7.3.6-VV',
        title: 'Design Verification & Validation (V&V)',
        description:
          'Objective V&V test protocol results confirming design outputs meet design inputs.',
        weight: 25,
        severity: 'critical',
        remediation:
          'Attach objective V&V test report via Jira UI or IDE MCP attach_compliance_evidence.'
      },
      {
        id: 'peer_approval',
        code: '7.3.9-CCB',
        title: 'Design Change Control Approval',
        description:
          'Independent QA/CCB review and authorization before merging or releasing.',
        weight: 15,
        severity: 'high',
        remediation:
          'Attach independent review / CCB approval evidence or link approved PR.'
      },
      {
        id: 'rollback_plan',
        code: '8.2.3-ROLL',
        title: 'Release Rollback & Field Safety Plan',
        description:
          'Documented reversion steps and post-market monitoring / rollback readiness.',
        weight: 10,
        severity: 'high',
        remediation:
          'Document reversion procedure in issue description, comment, or attached evidence.'
      },
      {
        id: 'change_ticket_hygiene',
        code: '4.2.5-REC',
        title: 'Controlled Record Completeness',
        description:
          'Complete controlled record metadata: owner, scope description, and issue links.',
        weight: 10,
        severity: 'medium',
        remediation:
          'Assign an owner and complete the change scope description.'
      }
    ]
  }
};

export const DEFAULT_FRAMEWORK_ID = 'SOC2';

export function getFramework(frameworkId) {
  if (!frameworkId) return FRAMEWORKS[DEFAULT_FRAMEWORK_ID];
  const normalized = String(frameworkId).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return FRAMEWORKS[normalized] || FRAMEWORKS[DEFAULT_FRAMEWORK_ID];
}

export function listFrameworks() {
  return Object.values(FRAMEWORKS).map((fw) => ({
    id: fw.id,
    name: fw.name,
    industry: fw.industry,
    shortLabel: fw.shortLabel,
    description: fw.description,
    controlCount: fw.controls.length
  }));
}

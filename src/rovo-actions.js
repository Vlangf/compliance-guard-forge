import {
  attachComplianceEvidence,
  createRemediationTasks,
  evaluateIssueCompliance,
  evaluateProjectReadiness,
  generateConfluenceEvidencePack,
  generateReleaseAuditPack
} from './compliance/engine';

/**
 * Rovo & Atlassian MCP Action 1:
 * Evaluates a Jira issue against the active (or requested) regulated-industry
 * compliance framework (SOC 2, HIPAA, or ISO 13485) using live Jira/Confluence/KVS context.
 */
export async function checkIssueCompliance(payload) {
  const { issueKey, framework } = payload || {};
  try {
    const report = await evaluateIssueCompliance(issueKey, framework || null);
    return {
      ok: true,
      issueKey: report.issueKey,
      summary: report.issueSummary,
      framework: report.framework.name,
      score: report.score,
      readinessStatus: report.readinessStatus,
      readinessLabel: report.readinessLabel,
      passedControls: `${report.passedCount}/${report.totalCount}`,
      failedCriticalCount: report.failedCriticalCount,
      gaps: report.gaps,
      controls: report.controls.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        passed: c.passed,
        severity: c.severity,
        source: c.evidenceSource,
        details: c.details
      })),
      evaluatedAt: report.evaluatedAt
    };
  } catch (err) {
    console.error('checkIssueCompliance action failed:', err);
    return {
      ok: false,
      error: err.message || 'Failed to evaluate issue compliance.'
    };
  }
}

/**
 * Rovo & Atlassian MCP Action 2:
 * Scans a Jira project (or recent accessible issues) to compute release-level
 * compliance readiness, blocking issues, and systemic control gaps.
 */
export async function getReleaseReadiness(payload) {
  const { projectKey, maxResults } = payload || {};
  try {
    const summary = await evaluateProjectReadiness(projectKey || null, maxResults || 15);
    return {
      ok: true,
      scope: summary.scope,
      framework: summary.framework.name,
      scannedCount: summary.scannedCount,
      averageScore: summary.averageScore,
      readyCount: summary.readyCount,
      atRiskCount: summary.atRiskCount,
      blockedCount: summary.blockedCount,
      controlStats: summary.controlStats,
      topSystemicGaps: summary.topGaps,
      issues: summary.issues,
      evaluatedAt: summary.evaluatedAt
    };
  } catch (err) {
    console.error('getReleaseReadiness action failed:', err);
    return {
      ok: false,
      error: err.message || 'Failed to scan project release readiness.'
    };
  }
}

/**
 * Rovo & Atlassian MCP Action 3:
 * Records verified compliance evidence for a specific control (from IDE via MCP or via Rovo Chat),
 * appends an audit comment to the Jira issue, and returns the recalculated compliance score.
 */
export async function attachEvidenceAction(payload) {
  const { issueKey, controlId, summary, artifactUrl, source, verifiedBy } = payload || {};
  try {
    const result = await attachComplianceEvidence({
      issueKey,
      controlId,
      summary,
      artifactUrl: artifactUrl || '',
      source: source || 'mcp-ide',
      verifiedBy: verifiedBy || 'AI Compliance Agent',
      postJiraComment: true
    });

    return {
      ok: true,
      issueKey: result.report.issueKey,
      recordedEvidence: result.record,
      jiraAuditCommentPosted: result.commentPosted,
      updatedScore: result.report.score,
      readinessStatus: result.report.readinessStatus,
      readinessLabel: result.report.readinessLabel,
      remainingGaps: result.report.gaps
    };
  } catch (err) {
    console.error('attachEvidenceAction failed:', err);
    return {
      ok: false,
      error: err.message || 'Failed to record compliance evidence.'
    };
  }
}

/**
 * Rovo & Atlassian MCP Action 4:
 * Compiles and publishes a structured Audit Evidence Pack page in Confluence
 * for a single Jira issue and records it in Forge KVS.
 */
export async function generateEvidencePackAction(payload) {
  const { issueKey, spaceId } = payload || {};
  try {
    const result = await generateConfluenceEvidencePack(issueKey, spaceId || null);
    return {
      ok: true,
      issueKey: result.report.issueKey,
      readinessScore: result.report.score,
      readinessLabel: result.report.readinessLabel,
      confluencePage: result.pack
    };
  } catch (err) {
    console.error('generateEvidencePackAction failed:', err);
    return {
      ok: false,
      error: err.message || 'Failed to generate Confluence Audit Evidence Pack.'
    };
  }
}

/**
 * Rovo & Atlassian MCP Action 5:
 * Automatically creates linked Jira remediation Tasks for all missing compliance controls
 * on a Jira issue so engineering teams can immediately assign and close gaps.
 */
export async function createRemediationTasksAction(payload) {
  const { issueKey } = payload || {};
  try {
    const result = await createRemediationTasks(issueKey);
    return {
      ok: true,
      ...result
    };
  } catch (err) {
    console.error('createRemediationTasksAction failed:', err);
    return {
      ok: false,
      error: err.message || 'Failed to create remediation tasks.'
    };
  }
}

/**
 * Rovo & Atlassian MCP Action 6:
 * Compiles an executive Release-Level Audit Sign-Off Pack in Confluence summarizing
 * all scanned issues, control pass rates, and release blockers for auditors.
 */
export async function generateReleasePackAction(payload) {
  const { projectKey, spaceId } = payload || {};
  try {
    const result = await generateReleaseAuditPack(projectKey || null, spaceId || null);
    return {
      ok: true,
      scope: result.readiness.scope,
      averageScore: result.readiness.averageScore,
      readyCount: result.readiness.readyCount,
      atRiskCount: result.readiness.atRiskCount,
      blockedCount: result.readiness.blockedCount,
      confluencePage: result.pack
    };
  } catch (err) {
    console.error('generateReleasePackAction failed:', err);
    return {
      ok: false,
      error: err.message || 'Failed to generate Executive Release Audit Pack.'
    };
  }
}

import Resolver from '@forge/resolver';
import {
  attachComplianceEvidence,
  createRemediationTasks,
  evaluateIssueCompliance,
  generateConfluenceEvidencePack,
  listConfluenceSpaces,
  setProjectFramework
} from '../compliance/engine';
import { listFrameworks } from '../compliance/frameworks';

const resolver = new Resolver();

/**
 * Helper to extract the current Jira issue key from Forge UI context or explicit payload.
 */
function resolveIssueKey(req) {
  return (
    req?.payload?.issueKey ||
    req?.context?.extension?.issue?.key ||
    null
  );
}

/**
 * Loads the live Compliance Passport report for the currently viewed Jira issue,
 * along with selectable industry frameworks and Confluence target spaces.
 */
resolver.define('getIssueCompliance', async (req) => {
  const issueKey = resolveIssueKey(req);
  if (!issueKey) {
    return {
      ok: false,
      error: 'Unable to determine the Jira issue key from Forge context.'
    };
  }

  try {
    const [report, spaces] = await Promise.all([
      evaluateIssueCompliance(issueKey),
      listConfluenceSpaces().catch(() => [])
    ]);

    return {
      ok: true,
      report,
      frameworks: listFrameworks(),
      spaces
    };
  } catch (err) {
    console.error('getIssueCompliance error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to evaluate issue compliance.'
    };
  }
});

/**
 * Updates the active regulated-industry compliance framework (SOC 2 / HIPAA / ISO 13485)
 * for the current issue's project and immediately re-evaluates the issue.
 */
resolver.define('changeFramework', async (req) => {
  const issueKey = resolveIssueKey(req);
  const { projectKey, frameworkId } = req.payload || {};

  try {
    const effectiveProject = projectKey || (issueKey ? issueKey.split('-')[0] : null);
    await setProjectFramework(effectiveProject, frameworkId);
    const report = await evaluateIssueCompliance(issueKey, frameworkId);
    return {
      ok: true,
      report
    };
  } catch (err) {
    console.error('changeFramework error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to switch compliance framework.'
    };
  }
});

/**
 * Records verified compliance evidence for a specific control directly from the Jira panel,
 * logs an audit comment on the issue, and recalculates the Compliance Readiness Score.
 */
resolver.define('attachEvidence', async (req) => {
  const issueKey = resolveIssueKey(req);
  const { controlId, summary, artifactUrl, verifiedBy } = req.payload || {};

  try {
    const result = await attachComplianceEvidence({
      issueKey,
      controlId,
      summary,
      artifactUrl,
      source: 'jira-ui',
      verifiedBy: verifiedBy || 'Jira User',
      postJiraComment: true
    });
    return {
      ok: true,
      ...result
    };
  } catch (err) {
    console.error('attachEvidence error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to attach compliance evidence.'
    };
  }
});

/**
 * Compiles a structured Audit Evidence Pack page in Confluence for the current Jira issue.
 */
resolver.define('generateEvidencePack', async (req) => {
  const issueKey = resolveIssueKey(req);
  const { spaceId } = req.payload || {};

  try {
    const result = await generateConfluenceEvidencePack(issueKey, spaceId || null);
    return {
      ok: true,
      ...result
    };
  } catch (err) {
    console.error('generateEvidencePack error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to generate Confluence Audit Evidence Pack.'
    };
  }
});

/**
 * Automatically creates linked Jira remediation Tasks for all missing compliance controls.
 */
resolver.define('createRemediationTasks', async (req) => {
  const issueKey = resolveIssueKey(req);
  try {
    const result = await createRemediationTasks(issueKey);
    return {
      ok: true,
      ...result
    };
  } catch (err) {
    console.error('createRemediationTasks error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to create remediation tasks.'
    };
  }
});

export const handler = resolver.getDefinitions();

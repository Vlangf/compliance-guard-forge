import Resolver from '@forge/resolver';
import {
  evaluateProjectReadiness,
  generateConfluenceEvidencePack,
  generateReleaseAuditPack,
  listConfluenceSpaces,
  listJiraProjects,
  setProjectFramework
} from '../compliance/engine';
import { listFrameworks } from '../compliance/frameworks';

const resolver = new Resolver();

/**
 * Loads the Release Readiness Dashboard across a selected Jira project (or all recent issues).
 */
resolver.define('getDashboardData', async (req) => {
  const { projectKey = null, maxResults = 15 } = req.payload || {};

  try {
    const [readiness, projects, spaces] = await Promise.all([
      evaluateProjectReadiness(projectKey || null, maxResults),
      listJiraProjects().catch(() => []),
      listConfluenceSpaces().catch(() => [])
    ]);

    return {
      ok: true,
      readiness,
      projects,
      spaces,
      frameworks: listFrameworks()
    };
  } catch (err) {
    console.error('getDashboardData error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to load release compliance readiness dashboard.'
    };
  }
});

/**
 * Updates the active compliance framework for a project and rescans release readiness.
 */
resolver.define('changeProjectFramework', async (req) => {
  const { projectKey, frameworkId } = req.payload || {};

  try {
    if (projectKey) {
      await setProjectFramework(projectKey, frameworkId);
    }
    const readiness = await evaluateProjectReadiness(projectKey || null, 15);
    return {
      ok: true,
      readiness
    };
  } catch (err) {
    console.error('changeProjectFramework error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to update compliance framework.'
    };
  }
});

/**
 * Generates a Confluence Audit Evidence Pack for any issue selected from the dashboard table.
 */
resolver.define('generatePackForIssue', async (req) => {
  const { issueKey, spaceId } = req.payload || {};

  try {
    const result = await generateConfluenceEvidencePack(issueKey, spaceId || null);
    return {
      ok: true,
      ...result
    };
  } catch (err) {
    console.error('generatePackForIssue error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to generate Audit Evidence Pack.'
    };
  }
});

/**
 * Generates an Executive Release-Level Audit Sign-Off Pack in Confluence covering all scanned issues.
 */
resolver.define('generateReleasePack', async (req) => {
  const { projectKey = null, spaceId = null } = req.payload || {};

  try {
    const result = await generateReleaseAuditPack(projectKey || null, spaceId || null);
    return {
      ok: true,
      ...result
    };
  } catch (err) {
    console.error('generateReleasePack error:', err);
    return {
      ok: false,
      error: err.message || 'Failed to generate Executive Release Audit Pack.'
    };
  }
});

export const handler = resolver.getDefinitions();

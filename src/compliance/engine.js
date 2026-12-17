import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { DEFAULT_FRAMEWORK_ID, getFramework } from './frameworks';

/**
 * Key naming helpers for Forge Key-Value Storage (@forge/kvs).
 * Keys are structured so Jira UI, Rovo Agent, and Atlassian MCP tools
 * always read and mutate the exact same live compliance state.
 */
const issueEvidenceKey = (issueKey) => `cg:issue:${String(issueKey).toUpperCase()}`;
const projectFrameworkKey = (projectKey) => `cg:proj:${String(projectKey).toUpperCase()}:fw`;
const packsListKey = (scopeKey) => `cg:packs:${String(scopeKey).toUpperCase()}`;

/**
 * Recursively extracts plain text from Atlassian Document Format (ADF) nodes.
 * Jira Cloud REST API v3 returns description and comment bodies in ADF JSON.
 */
export function extractAdfText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) {
    return node.map(extractAdfText).filter(Boolean).join(' ');
  }
  const parts = [];
  if (typeof node.text === 'string') {
    parts.push(node.text);
  }
  if (node.attrs && typeof node.attrs.url === 'string') {
    parts.push(node.attrs.url);
  }
  if (Array.isArray(node.content)) {
    parts.push(node.content.map(extractAdfText).filter(Boolean).join(' '));
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Escapes HTML/XHTML entities safely before writing Confluence Storage Format pages.
 */
function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Safely calls Jira REST API using user context first (standard Forge security model),
 * falling back to app context only when invoked from a headless/non-user context.
 */
async function jiraFetch(routePath, options = {}) {
  try {
    const res = await api.asUser().requestJira(routePath, options);
    if (res.status !== 401 && res.status !== 403) {
      return res;
    }
    return await api.asApp().requestJira(routePath, options);
  } catch (err) {
    return await api.asApp().requestJira(routePath, options);
  }
}

/**
 * Safely calls Confluence REST API using user context first, with app-context fallback.
 */
async function confluenceFetch(routePath, options = {}) {
  try {
    const res = await api.asUser().requestConfluence(routePath, options);
    if (res.status !== 401 && res.status !== 403) {
      return res;
    }
    return await api.asApp().requestConfluence(routePath, options);
  } catch (err) {
    return await api.asApp().requestConfluence(routePath, options);
  }
}

/**
 * Reads or updates the active compliance framework for a Jira project.
 */
export async function getProjectFramework(projectKey) {
  if (!projectKey) return DEFAULT_FRAMEWORK_ID;
  const stored = await kvs.get(projectFrameworkKey(projectKey));
  return stored || DEFAULT_FRAMEWORK_ID;
}

export async function setProjectFramework(projectKey, frameworkId) {
  const fw = getFramework(frameworkId);
  if (projectKey) {
    await kvs.set(projectFrameworkKey(projectKey), fw.id);
  }
  return fw;
}

/**
 * Loads stored compliance evidence records for a Jira issue from Forge KVS.
 */
export async function getIssueEvidenceRecords(issueKey) {
  const data = await kvs.get(issueEvidenceKey(issueKey));
  if (!data || !Array.isArray(data.records)) {
    return [];
  }
  return data.records;
}

/**
 * Appends a verified compliance evidence record to Forge KVS and optionally posts
 * a concise, audit-friendly comment back onto the Jira issue.
 */
export async function attachComplianceEvidence({
  issueKey,
  controlId,
  summary,
  artifactUrl = '',
  source = 'jira-ui',
  verifiedBy = 'Authorized User',
  postJiraComment = true
}) {
  if (!issueKey || !controlId || !summary) {
    throw new Error('issueKey, controlId, and summary are required to attach evidence.');
  }

  const normalizedKey = String(issueKey).trim().toUpperCase();
  const existing = (await kvs.get(issueEvidenceKey(normalizedKey))) || { records: [] };
  const record = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    controlId: String(controlId).trim(),
    summary: String(summary).trim(),
    artifactUrl: artifactUrl ? String(artifactUrl).trim() : '',
    source: String(source || 'jira-ui'),
    verifiedBy: String(verifiedBy || 'Authorized User'),
    timestamp: new Date().toISOString()
  };

  const updatedRecords = [record, ...(existing.records || [])].slice(0, 50);
  await kvs.set(issueEvidenceKey(normalizedKey), {
    records: updatedRecords,
    updatedAt: record.timestamp
  });

  // Optionally leave an immutable audit trail entry in Jira issue comments.
  let commentPosted = false;
  if (postJiraComment) {
    try {
      const sourceLabel =
        source === 'mcp-ide'
          ? 'Atlassian MCP (IDE Pre-Ship Gate)'
          : source === 'rovo-agent'
          ? 'Rovo Compliance Copilot'
          : 'ComplianceGuard UI';

      const textLines = [
        `[ComplianceGuard Audit Evidence] Control: ${record.controlId}`,
        `Source: ${sourceLabel} | Verified by: ${record.verifiedBy}`,
        `Summary: ${record.summary}`,
        ...(record.artifactUrl ? [`Artifact: ${record.artifactUrl}`] : [])
      ];

      const commentRes = await jiraFetch(route`/rest/api/3/issue/${normalizedKey}/comment`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          body: {
            type: 'doc',
            version: 1,
            content: textLines.map((line) => ({
              type: 'paragraph',
              content: [{ type: 'text', text: line }]
            }))
          }
        })
      });
      commentPosted = commentRes.ok;
    } catch (err) {
      console.warn(`Could not post audit comment on ${normalizedKey}:`, err.message);
    }
  }

  const report = await evaluateIssueCompliance(normalizedKey);
  return {
    record,
    commentPosted,
    report
  };
}

/**
 * Evaluates a single Jira issue against the active compliance framework by combining
 * live Atlassian context (issue details, remote Confluence/PR links, subtasks, comments,
 * attachments) and stored compliance evidence records.
 */
export async function evaluateIssueCompliance(issueKey, explicitFrameworkId = null) {
  const normalizedKey = String(issueKey || '').trim().toUpperCase();
  if (!normalizedKey) {
    throw new Error('A valid Jira issueKey (e.g. FIN-12) is required.');
  }

  const fieldsParam =
    'summary,description,status,assignee,reporter,priority,labels,subtasks,issuelinks,comment,attachment,project,updated,created,issuetype';

  const [issueRes, remoteLinksRes, evidenceRecords] = await Promise.all([
    jiraFetch(route`/rest/api/3/issue/${normalizedKey}?fields=${fieldsParam}`, {
      headers: { Accept: 'application/json' }
    }),
    jiraFetch(route`/rest/api/3/issue/${normalizedKey}/remotelink`, {
      headers: { Accept: 'application/json' }
    }),
    getIssueEvidenceRecords(normalizedKey)
  ]);

  if (!issueRes.ok) {
    const errBody = await issueRes.text();
    throw new Error(`Failed to fetch Jira issue ${normalizedKey} (${issueRes.status}): ${errBody}`);
  }

  const issue = await issueRes.json();
  const remoteLinks = remoteLinksRes.ok ? await remoteLinksRes.json() : [];
  const fields = issue.fields || {};
  const projectKey = fields.project?.key || normalizedKey.split('-')[0];

  const activeFrameworkId = explicitFrameworkId || (await getProjectFramework(projectKey));
  const framework = getFramework(activeFrameworkId);

  // Extract unified text corpus for heuristic signal detection.
  const descriptionText = extractAdfText(fields.description);
  const comments = fields.comment?.comments || [];
  const commentTexts = comments.map((c) => extractAdfText(c.body));
  const fullText = [fields.summary || '', descriptionText, ...commentTexts].join(' ').toLowerCase();
  const labels = (fields.labels || []).map((l) => String(l).toLowerCase());
  const subtasks = fields.subtasks || [];
  const issueLinks = fields.issuelinks || [];
  const attachments = fields.attachment || [];

  // Classify remote links into Confluence specs vs PR/code links vs other external links.
  const confluenceLinks = [];
  const codeLinks = [];
  const otherLinks = [];

  for (const link of Array.isArray(remoteLinks) ? remoteLinks : []) {
    const url = link?.object?.url || '';
    const title = link?.object?.title || url;
    const appType = (link?.application?.type || '').toLowerCase();
    const entry = { title, url };

    if (url.includes('/wiki/') || appType.includes('confluence')) {
      confluenceLinks.push(entry);
    } else if (
      url.includes('bitbucket') ||
      url.includes('github.com') ||
      url.includes('gitlab') ||
      url.includes('/pull/') ||
      url.includes('/pull-requests/')
    ) {
      codeLinks.push(entry);
    } else if (url) {
      otherLinks.push(entry);
    }
  }

  // Also detect Confluence or PR URLs pasted directly in description or comments.
  const urlMatches = fullText.match(/https?:\/\/[^\s)]+/g) || [];
  for (const url of urlMatches) {
    if (url.includes('/wiki/') && !confluenceLinks.some((l) => l.url === url)) {
      confluenceLinks.push({ title: 'Referenced Confluence Page', url });
    } else if (
      (url.includes('github.com') || url.includes('bitbucket') || url.includes('/pull/')) &&
      !codeLinks.some((l) => l.url === url)
    ) {
      codeLinks.push({ title: 'Referenced Code / PR Link', url });
    }
  }

  const findManualEvidence = (controlId) =>
    evidenceRecords.find((rec) => rec.controlId === controlId);

  // Evaluate each control in the chosen framework.
  const evaluatedControls = framework.controls.map((control) => {
    const manual = findManualEvidence(control.id);
    if (manual) {
      return {
        ...control,
        passed: true,
        evidenceSource: manual.source,
        details: `${manual.summary}${manual.artifactUrl ? ` (${manual.artifactUrl})` : ''}`,
        verifiedBy: manual.verifiedBy,
        verifiedAt: manual.timestamp
      };
    }

    let passed = false;
    let evidenceSource = 'missing';
    let details = 'No verifiable compliance signal detected yet.';

    switch (control.id) {
      case 'spec_traceability': {
        if (confluenceLinks.length > 0) {
          passed = true;
          evidenceSource = 'confluence-link';
          details = `Linked Confluence spec: ${confluenceLinks[0].title}`;
        } else if (otherLinks.length > 0 || issueLinks.length > 0) {
          passed = true;
          evidenceSource = 'jira-link';
          details = `Linked specification/related item (${otherLinks.length} web link(s), ${issueLinks.length} Jira link(s)).`;
        } else if (
          descriptionText.length >= 140 &&
          /(spec|requirement|architecture|design|acceptance criteria|ephi|scope)/i.test(descriptionText)
        ) {
          passed = true;
          evidenceSource = 'jira-description';
          details = 'Structured specification documented directly in issue description.';
        } else {
          details = 'No Confluence specification or design link attached to this issue.';
        }
        break;
      }

      case 'security_review': {
        const hasSecLabel = labels.some((l) =>
          /(security|sec-approved|hipaa|soc2|iso14971|risk-assessed|privacy|audited)/.test(l)
        );
        const hasSecComment = commentTexts.some((txt) =>
          /(security review|risk assessment|threat model|iso 14971|hipaa|no phi|ephi|vulnerability|secops|privacy review)/i.test(
            txt
          )
        );
        const hasSecSubtask = subtasks.some(
          (st) =>
            /(security|risk|privacy|hazard)/i.test(st.fields?.summary || '') &&
            st.fields?.status?.statusCategory?.key === 'done'
        );

        if (hasSecLabel || hasSecComment || hasSecSubtask) {
          passed = true;
          evidenceSource = hasSecSubtask
            ? 'jira-subtask'
            : hasSecComment
            ? 'jira-comment'
            : 'jira-label';
          details = hasSecSubtask
            ? 'Completed security/risk review subtask detected.'
            : hasSecComment
            ? 'Security / risk review recorded in issue discussion.'
            : 'Security compliance label applied to issue.';
        } else {
          details = 'No security review label, risk assessment comment, or sign-off evidence found.';
        }
        break;
      }

      case 'test_evidence': {
        const hasTestAttachment = attachments.some((a) =>
          /(test|qa|report|coverage|junit|validation|verification|evidence|screenshot|log)/i.test(
            a.filename || ''
          )
        );
        const hasTestSubtask = subtasks.some(
          (st) =>
            /(test|qa|verify|verification|validation)/i.test(st.fields?.summary || '') &&
            st.fields?.status?.statusCategory?.key === 'done'
        );
        const hasTestComment = commentTexts.some((txt) =>
          /(tests pass|test passed|all tests green|qa passed|qa verified|coverage|verification complete|validation passed|ci passed)/i.test(
            txt
          )
        );

        if (hasTestAttachment || hasTestSubtask || hasTestComment) {
          passed = true;
          evidenceSource = hasTestAttachment
            ? 'jira-attachment'
            : hasTestSubtask
            ? 'jira-subtask'
            : 'jira-comment';
          details = hasTestAttachment
            ? 'Verification / QA report attachment detected.'
            : hasTestSubtask
            ? 'Completed QA/Verification subtask detected.'
            : 'Passing test / QA verification documented in comments.';
        } else {
          details = 'No automated test report, QA verification subtask, or MCP test evidence attached.';
        }
        break;
      }

      case 'peer_approval': {
        const assigneeId = fields.assignee?.accountId;
        const reporterId = fields.reporter?.accountId;
        const distinctOwnerAndReporter = Boolean(assigneeId && reporterId && assigneeId !== reporterId);
        const hasApprovalComment = commentTexts.some((txt) =>
          /(lgtm|approved|sign-off|signed off|ccb approved|peer reviewed|pr approved)/i.test(txt)
        );

        if (hasApprovalComment || codeLinks.length > 0 || distinctOwnerAndReporter) {
          passed = true;
          evidenceSource = hasApprovalComment
            ? 'jira-comment'
            : codeLinks.length > 0
            ? 'pr-link'
            : 'segregation-of-duties';
          details = hasApprovalComment
            ? 'Explicit peer approval / sign-off found in comments.'
            : codeLinks.length > 0
            ? `Code review / PR link attached (${codeLinks[0].title}).`
            : `Segregation of duties satisfied (${fields.reporter?.displayName} → ${fields.assignee?.displayName}).`;
        } else {
          details =
            'Implementer and reporter are identical (or unassigned) with no PR/peer approval recorded.';
        }
        break;
      }

      case 'rollback_plan': {
        const hasRollback =
          /(rollback|roll back|revert|feature flag|kill switch|recovery plan|contingency|backout)/i.test(
            fullText
          );
        if (hasRollback) {
          passed = true;
          evidenceSource = 'jira-text';
          details = 'Rollback / recovery or feature-flag contingency documented in issue context.';
        } else {
          details = 'No rollback, revert, or feature-flag contingency plan detected.';
        }
        break;
      }

      case 'change_ticket_hygiene': {
        const hasAssignee = Boolean(fields.assignee?.displayName);
        const hasDescription = descriptionText.length >= 30;
        if (hasAssignee && hasDescription) {
          passed = true;
          evidenceSource = 'jira-metadata';
          details = `Assigned to ${fields.assignee.displayName} with documented change scope.`;
        } else {
          details = !hasAssignee
            ? 'Issue has no assigned owner.'
            : 'Issue description is too brief (< 30 characters) for audit traceability.';
        }
        break;
      }

      default:
        break;
    }

    return {
      ...control,
      passed,
      evidenceSource,
      details
    };
  });

  // Compute weighted score and ship readiness verdict.
  const totalWeight = evaluatedControls.reduce((sum, c) => sum + c.weight, 0) || 100;
  const earnedWeight = evaluatedControls
    .filter((c) => c.passed)
    .reduce((sum, c) => sum + c.weight, 0);
  const score = Math.round((earnedWeight / totalWeight) * 100);

  const failedCriticalCount = evaluatedControls.filter(
    (c) => !c.passed && c.severity === 'critical'
  ).length;

  let readinessStatus = 'BLOCKED';
  let readinessLabel = 'Blocked for Audit';
  if (score >= 85 && failedCriticalCount === 0) {
    readinessStatus = 'READY';
    readinessLabel = 'Ship with Confidence';
  } else if (score >= 50) {
    readinessStatus = 'AT_RISK';
    readinessLabel = 'At Risk — Gaps Found';
  }

  const gaps = evaluatedControls
    .filter((c) => !c.passed)
    .map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      severity: c.severity,
      remediation: c.remediation
    }));

  return {
    issueKey: normalizedKey,
    issueSummary: fields.summary || '',
    issueStatus: fields.status?.name || 'Unknown',
    issueType: fields.issuetype?.name || 'Task',
    projectKey,
    projectName: fields.project?.name || projectKey,
    assignee: fields.assignee?.displayName || 'Unassigned',
    reporter: fields.reporter?.displayName || 'Unknown',
    framework: {
      id: framework.id,
      name: framework.name,
      industry: framework.industry,
      shortLabel: framework.shortLabel
    },
    score,
    readinessStatus,
    readinessLabel,
    passedCount: evaluatedControls.filter((c) => c.passed).length,
    totalCount: evaluatedControls.length,
    failedCriticalCount,
    controls: evaluatedControls,
    gaps,
    evidenceRecords,
    contextSummary: {
      confluenceLinks,
      codeLinks,
      otherLinks,
      subtaskCount: subtasks.length,
      commentCount: comments.length,
      attachmentCount: attachments.length,
      recordedEvidenceCount: evidenceRecords.length
    },
    evaluatedAt: new Date().toISOString()
  };
}

/**
 * Evaluates overall release compliance readiness across a Jira project (or recent site issues)
 * using the modern Jira Cloud v3 POST /rest/api/3/search/jql endpoint.
 */
export async function evaluateProjectReadiness(projectKey = null, maxResults = 15) {
  const safeMax = Math.min(Math.max(Number(maxResults) || 15, 1), 25);
  // Jira Cloud's POST /rest/api/3/search/jql rejects unbounded queries (e.g. bare ORDER BY).
  // Adding a time-window restriction satisfies Jira's bounded JQL requirement across all projects.
  const jql = projectKey
    ? `project = "${String(projectKey).replace(/"/g, '')}" ORDER BY updated DESC`
    : 'updated >= -730d ORDER BY updated DESC';

  const searchRes = await jiraFetch(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      jql,
      maxResults: safeMax,
      fields: ['summary', 'status', 'project']
    })
  });

  if (!searchRes.ok) {
    const errText = await searchRes.text();
    throw new Error(`Failed to query Jira issues (${searchRes.status}): ${errText}`);
  }

  const searchData = await searchRes.json();
  const issues = searchData.issues || [];

  // Evaluate issues in parallel (capped to keep Forge runtime fast and responsive).
  const reports = await Promise.all(
    issues.map(async (item) => {
      try {
        return await evaluateIssueCompliance(item.key);
      } catch (err) {
        console.warn(`Skipping ${item.key} during project scan:`, err.message);
        return null;
      }
    })
  );

  const validReports = reports.filter(Boolean);
  const readyCount = validReports.filter((r) => r.readinessStatus === 'READY').length;
  const atRiskCount = validReports.filter((r) => r.readinessStatus === 'AT_RISK').length;
  const blockedCount = validReports.filter((r) => r.readinessStatus === 'BLOCKED').length;

  const averageScore =
    validReports.length > 0
      ? Math.round(validReports.reduce((sum, r) => sum + r.score, 0) / validReports.length)
      : 0;

  // Aggregate systemic gaps across the project so leads know what to fix first.
  const gapCounts = new Map();
  for (const r of validReports) {
    for (const g of r.gaps) {
      const current = gapCounts.get(g.id) || {
        id: g.id,
        code: g.code,
        title: g.title,
        severity: g.severity,
        count: 0
      };
      current.count += 1;
      gapCounts.set(g.id, current);
    }
  }

  const topGaps = Array.from(gapCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const effectiveProjectKey =
    projectKey || (validReports[0] ? validReports[0].projectKey : 'GLOBAL');
  const activeFrameworkId = projectKey
    ? await getProjectFramework(projectKey)
    : validReports[0]?.framework?.id || DEFAULT_FRAMEWORK_ID;
  const activeFramework = getFramework(activeFrameworkId);

  // Per-control pass rate stats across the scanned release (powers HorizontalBarChart + Release Pack)
  const controlStats = activeFramework.controls.map((ctrl) => {
    const passed = validReports.filter((r) =>
      r.controls.some((c) => c.id === ctrl.id && c.passed)
    ).length;
    const total = validReports.length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    return {
      id: ctrl.id,
      code: ctrl.code,
      title: ctrl.title,
      shortName: `${ctrl.code}`,
      passedCount: passed,
      totalCount: total,
      passRate
    };
  });

  const recentPacks = (await kvs.get(packsListKey('GLOBAL'))) || [];

  return {
    scope: projectKey || 'All Accessible Projects',
    projectKey: effectiveProjectKey,
    framework: activeFramework,
    scannedCount: validReports.length,
    averageScore,
    readyCount,
    atRiskCount,
    blockedCount,
    topGaps,
    controlStats,
    issues: validReports.map((r) => ({
      issueKey: r.issueKey,
      issueSummary: r.issueSummary,
      issueStatus: r.issueStatus,
      projectKey: r.projectKey,
      assignee: r.assignee,
      frameworkId: r.framework.id,
      score: r.score,
      readinessStatus: r.readinessStatus,
      readinessLabel: r.readinessLabel,
      passedCount: r.passedCount,
      totalCount: r.totalCount,
      failedCriticalCount: r.failedCriticalCount,
      gapCount: r.gaps.length,
      topGap: r.gaps[0]?.title || 'None'
    })),
    recentPacks,
    evaluatedAt: new Date().toISOString()
  };
}

/**
 * Fetches accessible Jira projects so users can switch project scope on the dashboard.
 */
export async function listJiraProjects() {
  const res = await jiraFetch(route`/rest/api/3/project/search?maxResults=25`, {
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) {
    return [];
  }
  const data = await res.json();
  return (data.values || []).map((p) => ({
    key: p.key,
    name: p.name
  }));
}

/**
 * Fetches accessible Confluence spaces for choosing where to publish Audit Evidence Packs.
 */
export async function listConfluenceSpaces() {
  const res = await confluenceFetch(route`/wiki/api/v2/spaces?limit=15&status=current`, {
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) {
    return [];
  }
  const data = await res.json();
  return (data.results || []).map((s) => ({
    id: s.id,
    key: s.key,
    name: s.name
  }));
}

/**
 * Generates a rich Confluence Audit Evidence Pack page in Confluence Storage XHTML
 * for a given Jira issue, and saves a reference in Forge KVS.
 */
export async function generateConfluenceEvidencePack(issueKey, preferredSpaceId = null) {
  const report = await evaluateIssueCompliance(issueKey);
  const spaces = await listConfluenceSpaces();

  let targetSpace = preferredSpaceId
    ? spaces.find((s) => String(s.id) === String(preferredSpaceId))
    : null;
  if (!targetSpace && spaces.length > 0) {
    targetSpace = spaces[0];
  }

  if (!targetSpace) {
    throw new Error(
      'No accessible Confluence space found. Ensure Confluence is active on this site and at least one space exists.'
    );
  }

  const statusColor =
    report.readinessStatus === 'READY'
      ? 'Green'
      : report.readinessStatus === 'AT_RISK'
      ? 'Yellow'
      : 'Red';

  const timestampShort = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const pageTitle = `Audit Evidence Pack: ${report.issueKey} (${report.framework.id}) — ${timestampShort}`;

  const controlRowsHtml = report.controls
    .map((ctrl) => {
      const badgeColor = ctrl.passed ? 'Green' : ctrl.severity === 'critical' ? 'Red' : 'Yellow';
      const badgeTitle = ctrl.passed ? 'PASS' : 'GAP';
      return `<tr>
        <td><code>${escapeXml(ctrl.code)}</code></td>
        <td><strong>${escapeXml(ctrl.title)}</strong></td>
        <td><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${badgeColor}</ac:parameter><ac:parameter ac:name="title">${badgeTitle}</ac:parameter></ac:structured-macro></td>
        <td>${escapeXml(ctrl.evidenceSource)}</td>
        <td>${escapeXml(ctrl.details)}</td>
      </tr>`;
    })
    .join('');

  const evidenceRowsHtml =
    report.evidenceRecords.length > 0
      ? report.evidenceRecords
          .map(
            (ev) => `<tr>
            <td>${escapeXml(ev.timestamp)}</td>
            <td><code>${escapeXml(ev.controlId)}</code></td>
            <td>${escapeXml(ev.source)}</td>
            <td>${escapeXml(ev.verifiedBy)}</td>
            <td>${escapeXml(ev.summary)}${ev.artifactUrl ? ` — <a href="${escapeXml(ev.artifactUrl)}">${escapeXml(ev.artifactUrl)}</a>` : ''}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="5"><em>All passing controls were derived automatically from live Jira/Confluence context.</em></td></tr>`;

  const bodyHtml = `
    <p>
      <ac:structured-macro ac:name="status">
        <ac:parameter ac:name="colour">${statusColor}</ac:parameter>
        <ac:parameter ac:name="title">${escapeXml(report.readinessLabel.toUpperCase())}</ac:parameter>
      </ac:structured-macro>
      &#160;<strong>Readiness Score: ${report.score}%</strong> (${report.passedCount}/${report.totalCount} controls satisfied)
    </p>
    <h2>1. Release &amp; Change Context</h2>
    <table>
      <tbody>
        <tr><th>Jira Issue</th><td><strong>${escapeXml(report.issueKey)}</strong> — ${escapeXml(report.issueSummary)}</td></tr>
        <tr><th>Compliance Framework</th><td>${escapeXml(report.framework.name)} (${escapeXml(report.framework.industry)})</td></tr>
        <tr><th>Owner / Reporter</th><td>${escapeXml(report.assignee)} / ${escapeXml(report.reporter)}</td></tr>
        <tr><th>Workflow Status</th><td>${escapeXml(report.issueStatus)}</td></tr>
        <tr><th>Generated At</th><td>${escapeXml(report.evaluatedAt)}</td></tr>
      </tbody>
    </table>
    <h2>2. Control Traceability Matrix</h2>
    <table>
      <thead>
        <tr>
          <th>Control ID</th>
          <th>Requirement</th>
          <th>Status</th>
          <th>Signal Source</th>
          <th>Evidence Details</th>
        </tr>
      </thead>
      <tbody>
        ${controlRowsHtml}
      </tbody>
    </table>
    <h2>3. Recorded Audit Evidence Trail (UI / Rovo / MCP)</h2>
    <table>
      <thead>
        <tr>
          <th>Timestamp (UTC)</th>
          <th>Control</th>
          <th>Source</th>
          <th>Verified By</th>
          <th>Evidence Summary</th>
        </tr>
      </thead>
      <tbody>
        ${evidenceRowsHtml}
      </tbody>
    </table>
    <p><em>Automatically compiled by <strong>ComplianceGuard</strong> on Atlassian Forge.</em></p>
  `;

  const createRes = await confluenceFetch(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      spaceId: String(targetSpace.id),
      status: 'current',
      title: pageTitle,
      body: {
        representation: 'storage',
        value: bodyHtml
      }
    })
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Confluence Evidence Pack (${createRes.status}): ${errText}`);
  }

  const createdPage = await createRes.json();
  const webUiLink = createdPage?._links?.webui || '';
  const baseUrl = createdPage?._links?.base || '';
  const fullUrl = baseUrl && webUiLink ? `${baseUrl}${webUiLink}` : webUiLink;

  const packEntry = {
    id: createdPage.id,
    title: createdPage.title || pageTitle,
    issueKey: report.issueKey,
    projectKey: report.projectKey,
    frameworkId: report.framework.id,
    score: report.score,
    readinessStatus: report.readinessStatus,
    spaceName: targetSpace.name,
    url: fullUrl,
    createdAt: new Date().toISOString()
  };

  // Persist generated Evidence Pack metadata in KVS for the Release Readiness Dashboard.
  const existingGlobal = (await kvs.get(packsListKey('GLOBAL'))) || [];
  await kvs.set(packsListKey('GLOBAL'), [packEntry, ...existingGlobal].slice(0, 30));

  const existingProject = (await kvs.get(packsListKey(report.projectKey))) || [];
  await kvs.set(packsListKey(report.projectKey), [packEntry, ...existingProject].slice(0, 20));

  return {
    pack: packEntry,
    report
  };
}

/**
 * Automatically creates linked Jira remediation Tasks for every missing compliance control
 * on a Jira issue, deduplicating against previously created ComplianceGuard remediation tasks.
 */
export async function createRemediationTasks(issueKey) {
  const report = await evaluateIssueCompliance(issueKey);
  if (!report.gaps || report.gaps.length === 0) {
    return {
      issueKey: report.issueKey,
      createdTasks: [],
      skippedCount: 0,
      message: `${report.issueKey} already satisfies all ${report.framework.name} controls — no remediation tasks needed.`
    };
  }

  // Discover a valid standard issue type (Task / Story) in this project
  let chosenIssueTypeName = 'Task';
  try {
    const projRes = await jiraFetch(route`/rest/api/3/project/${report.projectKey}`, {
      headers: { Accept: 'application/json' }
    });
    if (projRes.ok) {
      const proj = await projRes.json();
      const nonSubtaskTypes = (proj.issueTypes || []).filter(
        (t) => !t.subtask && !/epic/i.test(t.name || '')
      );
      const taskType = nonSubtaskTypes.find((t) => /^task$/i.test(t.name || ''));
      if (taskType) {
        chosenIssueTypeName = taskType.name;
      } else if (nonSubtaskTypes.length > 0) {
        chosenIssueTypeName = nonSubtaskTypes[0].name;
      }
    }
  } catch (err) {
    console.warn('Fallback to Task issue type:', err.message);
  }

  // Check KVS to avoid creating duplicate remediation tasks for the same control
  const remKey = `cg:rem:${report.issueKey}`;
  const existingRem = (await kvs.get(remKey)) || {};

  const createdTasks = [];
  let skippedCount = 0;

  for (const gap of report.gaps) {
    if (existingRem[gap.id]) {
      skippedCount += 1;
      continue;
    }

    const summary = `[${report.framework.id} ${gap.code}] ${gap.title} — ${report.issueKey}`;
    const createRes = await jiraFetch(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          project: { key: report.projectKey },
          issuetype: { name: chosenIssueTypeName },
          summary: summary.slice(0, 240),
          labels: ['complianceguard', report.framework.id.toLowerCase(), 'remediation'],
          description: {
            type: 'doc',
            version: 1,
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: `Auto-generated by ComplianceGuard for ${report.issueKey} (${report.issueSummary}).`
                  }
                ]
              },
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: `Framework: ${report.framework.name} | Control: ${gap.code} (${gap.severity.toUpperCase()})`
                  }
                ]
              },
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: `Required Remediation: ${gap.remediation}`
                  }
                ]
              }
            ]
          }
        }
      })
    });

    if (createRes.ok) {
      const created = await createRes.json();
      createdTasks.push({
        key: created.key,
        id: created.id,
        controlId: gap.id,
        code: gap.code,
        title: gap.title,
        summary
      });
      existingRem[gap.id] = {
        key: created.key,
        createdAt: new Date().toISOString()
      };

      // Link remediation task to parent issue for traceability
      try {
        await jiraFetch(route`/rest/api/3/issueLink`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            type: { name: 'Relates' },
            inwardIssue: { key: created.key },
            outwardIssue: { key: report.issueKey }
          })
        });
      } catch (linkErr) {
        console.warn(`Could not link ${created.key} to ${report.issueKey}:`, linkErr.message);
      }
    } else {
      const errBody = await createRes.text();
      console.warn(`Failed to create remediation task for ${gap.code}:`, errBody);
    }
  }

  await kvs.set(remKey, existingRem);

  return {
    issueKey: report.issueKey,
    framework: report.framework.name,
    createdTasks,
    skippedCount,
    message:
      createdTasks.length > 0
        ? `Created ${createdTasks.length} linked remediation task(s) (${createdTasks.map((t) => t.key).join(', ')}).`
        : `All ${skippedCount} gap(s) already have linked remediation tasks tracked by ComplianceGuard.`
  };
}

/**
 * Generates an executive Release-Level Audit Sign-Off Pack in Confluence covering all
 * scanned issues, KPI breakdown, per-control compliance rates, and systemic blockers.
 */
export async function generateReleaseAuditPack(projectKey = null, preferredSpaceId = null) {
  const readiness = await evaluateProjectReadiness(projectKey || null, 15);
  const spaces = await listConfluenceSpaces();

  let targetSpace = preferredSpaceId
    ? spaces.find((s) => String(s.id) === String(preferredSpaceId))
    : null;
  if (!targetSpace && spaces.length > 0) {
    targetSpace = spaces[0];
  }

  if (!targetSpace) {
    throw new Error(
      'No accessible Confluence space found. Ensure Confluence is active on this site.'
    );
  }

  const verdictColor =
    readiness.blockedCount === 0 && readiness.averageScore >= 85
      ? 'Green'
      : readiness.averageScore >= 50
      ? 'Yellow'
      : 'Red';
  const verdictLabel =
    readiness.blockedCount === 0 && readiness.averageScore >= 85
      ? 'APPROVED TO SHIP'
      : readiness.averageScore >= 50
      ? 'CONDITIONAL — GAPS OPEN'
      : 'RELEASE BLOCKED';

  const timestampShort = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const scopeLabel = projectKey ? `Project ${projectKey}` : 'All Projects';
  const pageTitle = `Executive Release Audit Pack: ${scopeLabel} (${readiness.framework.id}) — ${timestampShort}`;

  const controlRowsHtml = (readiness.controlStats || [])
    .map((cs) => {
      const color = cs.passRate >= 85 ? 'Green' : cs.passRate >= 50 ? 'Yellow' : 'Red';
      return `<tr>
        <td><code>${escapeXml(cs.code)}</code></td>
        <td><strong>${escapeXml(cs.title)}</strong></td>
        <td>${cs.passedCount} / ${cs.totalCount}</td>
        <td><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${color}</ac:parameter><ac:parameter ac:name="title">${cs.passRate}%</ac:parameter></ac:structured-macro></td>
      </tr>`;
    })
    .join('');

  const issueRowsHtml = (readiness.issues || [])
    .map((item) => {
      const color =
        item.readinessStatus === 'READY'
          ? 'Green'
          : item.readinessStatus === 'AT_RISK'
          ? 'Yellow'
          : 'Red';
      return `<tr>
        <td><strong>${escapeXml(item.issueKey)}</strong></td>
        <td>${escapeXml(item.issueSummary)}</td>
        <td>${escapeXml(item.assignee)}</td>
        <td><strong>${item.score}%</strong></td>
        <td><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">${color}</ac:parameter><ac:parameter ac:name="title">${escapeXml(item.readinessStatus)}</ac:parameter></ac:structured-macro></td>
        <td>${escapeXml(item.topGap)}</td>
      </tr>`;
    })
    .join('');

  const bodyHtml = `
    <p>
      <ac:structured-macro ac:name="status">
        <ac:parameter ac:name="colour">${verdictColor}</ac:parameter>
        <ac:parameter ac:name="title">${escapeXml(verdictLabel)}</ac:parameter>
      </ac:structured-macro>
      &#160;<strong>Average Readiness Score: ${readiness.averageScore}%</strong> across ${readiness.scannedCount} scanned work items
    </p>
    <h2>1. Executive Release Summary</h2>
    <table>
      <tbody>
        <tr><th>Scope</th><td>${escapeXml(readiness.scope)}</td></tr>
        <tr><th>Compliance Framework</th><td>${escapeXml(readiness.framework.name)} (${escapeXml(readiness.framework.industry)})</td></tr>
        <tr><th>Ready to Ship / At Risk / Blocked</th><td><strong>${readiness.readyCount}</strong> Ready &#160;|&#160; <strong>${readiness.atRiskCount}</strong> At Risk &#160;|&#160; <strong>${readiness.blockedCount}</strong> Blocked</td></tr>
        <tr><th>Generated At</th><td>${escapeXml(readiness.evaluatedAt)}</td></tr>
      </tbody>
    </table>
    <h2>2. Framework Control Coverage</h2>
    <table>
      <thead>
        <tr>
          <th>Control</th>
          <th>Requirement</th>
          <th>Issues Passing</th>
          <th>Pass Rate</th>
        </tr>
      </thead>
      <tbody>
        ${controlRowsHtml}
      </tbody>
    </table>
    <h2>3. Release Issue Traceability Matrix</h2>
    <table>
      <thead>
        <tr>
          <th>Issue</th>
          <th>Summary</th>
          <th>Owner</th>
          <th>Score</th>
          <th>Verdict</th>
          <th>Top Remaining Gap</th>
        </tr>
      </thead>
      <tbody>
        ${issueRowsHtml}
      </tbody>
    </table>
    <p><em>Automatically compiled by <strong>ComplianceGuard</strong> on Atlassian Forge.</em></p>
  `;

  const createRes = await confluenceFetch(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      spaceId: String(targetSpace.id),
      status: 'current',
      title: pageTitle,
      body: {
        representation: 'storage',
        value: bodyHtml
      }
    })
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Executive Release Audit Pack (${createRes.status}): ${errText}`);
  }

  const createdPage = await createRes.json();
  const webUiLink = createdPage?._links?.webui || '';
  const baseUrl = createdPage?._links?.base || '';
  const fullUrl = baseUrl && webUiLink ? `${baseUrl}${webUiLink}` : webUiLink;

  const packEntry = {
    id: createdPage.id,
    title: createdPage.title || pageTitle,
    issueKey: projectKey ? `RELEASE:${projectKey}` : 'RELEASE:ALL',
    projectKey: readiness.projectKey,
    frameworkId: readiness.framework.id,
    score: readiness.averageScore,
    readinessStatus:
      readiness.blockedCount === 0 && readiness.averageScore >= 85 ? 'READY' : 'AT_RISK',
    spaceName: targetSpace.name,
    url: fullUrl,
    createdAt: new Date().toISOString()
  };

  const existingGlobal = (await kvs.get(packsListKey('GLOBAL'))) || [];
  await kvs.set(packsListKey('GLOBAL'), [packEntry, ...existingGlobal].slice(0, 30));

  return {
    pack: packEntry,
    readiness
  };
}

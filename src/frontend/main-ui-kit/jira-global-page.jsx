import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Code,
  CodeBlock,
  DonutChart,
  DynamicTable,
  Heading,
  HorizontalBarChart,
  Inline,
  Link,
  LoadingButton,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';

const pageWrapperStyle = xcss({
  padding: 'space.300'
});

const metricCardStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.150',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  minWidth: '150px'
});

const selectBoxStyle = xcss({
  minWidth: '210px'
});

const chartBoxStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  minWidth: '330px'
});

const infoBoxStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width'
});

function getReadinessAppearance(status) {
  if (status === 'READY') return 'success';
  if (status === 'AT_RISK') return 'inprogress';
  return 'removed';
}

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "atlassian-rovo-mcp": {
      "url": "https://mcp.atlassian.com/v2/mcp"
    }
  }
}`;

const ReleaseReadinessDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState('');
  const [exportingKey, setExportingKey] = useState(null);
  const [exportingRelease, setExportingRelease] = useState(false);

  const [readiness, setReadiness] = useState(null);
  const [projects, setProjects] = useState([]);
  const [frameworks, setFrameworks] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [createdReleasePack, setCreatedReleasePack] = useState(null);

  const loadDashboard = useCallback(async (projectKeyOverride = null) => {
    setLoading(true);
    setError(null);
    const activeProject = projectKeyOverride !== null ? projectKeyOverride : selectedProject;
    try {
      const res = await invoke('getDashboardData', {
        projectKey: activeProject || null,
        maxResults: 15
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Could not load release readiness dashboard.');
        return;
      }
      setReadiness(res.readiness);
      setProjects(res.projects || []);
      setFrameworks(res.frameworks || []);
      setSpaces(res.spaces || []);
    } catch (err) {
      setError(err.message || 'Unexpected error loading dashboard.');
    } finally {
      setLoading(false);
    }
  }, [selectedProject]);

  useEffect(() => {
    loadDashboard('');
  }, [loadDashboard]);

  const handleProjectChange = (opt) => {
    const nextProject = opt ? opt.value : '';
    setSelectedProject(nextProject);
    setFeedback(null);
    setCreatedReleasePack(null);
    loadDashboard(nextProject);
  };

  const handleFrameworkChange = async (opt) => {
    if (!opt || !readiness) return;
    const targetProject = selectedProject || readiness.projectKey;
    if (!targetProject || targetProject === 'GLOBAL') {
      setError('Select a specific Jira project first to change its compliance profile.');
      return;
    }
    setLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await invoke('changeProjectFramework', {
        projectKey: targetProject,
        frameworkId: opt.value
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to switch project framework.');
        return;
      }
      setReadiness(res.readiness);
      setFeedback(`Switched project ${targetProject} to ${res.readiness.framework.name}.`);
    } catch (err) {
      setError(err.message || 'Error switching framework.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPack = async (issueKey) => {
    setExportingKey(issueKey);
    setError(null);
    setFeedback(null);
    try {
      const defaultSpaceId = spaces.length > 0 ? String(spaces[0].id) : null;
      const res = await invoke('generatePackForIssue', {
        issueKey,
        spaceId: defaultSpaceId
      });
      if (!res || !res.ok) {
        setError(res?.error || `Failed to export Evidence Pack for ${issueKey}.`);
        return;
      }
      setFeedback(
        `Published Confluence Audit Evidence Pack for ${issueKey} in space "${res.pack.spaceName}".`
      );
      await loadDashboard(selectedProject);
    } catch (err) {
      setError(err.message || 'Failed to publish Evidence Pack.');
    } finally {
      setExportingKey(null);
    }
  };

  const handleExportReleasePack = async () => {
    setExportingRelease(true);
    setError(null);
    setFeedback(null);
    try {
      const defaultSpaceId = spaces.length > 0 ? String(spaces[0].id) : null;
      const res = await invoke('generateReleasePack', {
        projectKey: selectedProject || null,
        spaceId: defaultSpaceId
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to publish Executive Release Audit Pack.');
        return;
      }
      setCreatedReleasePack(res.pack);
      setFeedback(
        `Published Executive Release Audit Pack to Confluence space "${res.pack.spaceName}".`
      );
      await loadDashboard(selectedProject);
    } catch (err) {
      setError(err.message || 'Failed to export Executive Release Audit Pack.');
    } finally {
      setExportingRelease(false);
    }
  };

  if (loading && !readiness) {
    return (
      <Box xcss={pageWrapperStyle}>
        <Stack space="space.200" alignInline="center">
          <Spinner size="large" />
          <Text>Scanning Jira release context for compliance readiness...</Text>
        </Stack>
      </Box>
    );
  }

  const projectOptions = [
    { label: 'All Accessible Projects', value: '' },
    ...projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))
  ];
  const selectedProjectOption =
    projectOptions.find((o) => o.value === selectedProject) || projectOptions[0];

  const frameworkOptions = frameworks.map((fw) => ({
    label: `${fw.shortLabel} (${fw.name})`,
    value: fw.id
  }));
  const selectedFrameworkOption =
    frameworkOptions.find((o) => o.value === readiness?.framework?.id) || frameworkOptions[0];

  // Chart datasets for DonutChart and HorizontalBarChart
  const verdictChartData = readiness
    ? [
        { category: 'Ready to Ship', label: 'Ready to Ship', value: readiness.readyCount },
        { category: 'At Risk', label: 'At Risk', value: readiness.atRiskCount },
        { category: 'Blocked for Audit', label: 'Blocked for Audit', value: readiness.blockedCount }
      ].filter((d) => d.value > 0)
    : [];

  const controlCoverageData = (readiness?.controlStats || []).map((cs) => ({
    control: cs.shortName,
    passRate: cs.passRate
  }));

  const issuesHead = {
    cells: [
      { key: 'key', content: 'Issue', width: 12 },
      { key: 'summary', content: 'Summary', width: 28 },
      { key: 'score', content: 'Score', width: 10 },
      { key: 'verdict', content: 'Ship Verdict', width: 16 },
      { key: 'gap', content: 'Top Remaining Gap', width: 20 },
      { key: 'action', content: 'Audit Pack', width: 14 }
    ]
  };

  const issuesRows = (readiness?.issues || []).map((item) => ({
    key: item.issueKey,
    cells: [
      {
        key: `${item.issueKey}-key`,
        content: (
          <Stack space="space.050">
            <Strong>{item.issueKey}</Strong>
            <Lozenge appearance="default">{item.frameworkId}</Lozenge>
          </Stack>
        )
      },
      {
        key: `${item.issueKey}-summary`,
        content: (
          <Stack space="space.050">
            <Text>{item.issueSummary}</Text>
            <Text>
              Owner: {item.assignee} • {item.issueStatus}
            </Text>
          </Stack>
        )
      },
      {
        key: `${item.issueKey}-score`,
        content: <Strong>{item.score}%</Strong>
      },
      {
        key: `${item.issueKey}-verdict`,
        content: (
          <Lozenge appearance={getReadinessAppearance(item.readinessStatus)} isBold>
            {item.readinessLabel}
          </Lozenge>
        )
      },
      {
        key: `${item.issueKey}-gap`,
        content: <Text>{item.topGap}</Text>
      },
      {
        key: `${item.issueKey}-action`,
        content: (
          <LoadingButton
            appearance="subtle"
            isLoading={exportingKey === item.issueKey}
            onClick={() => handleExportPack(item.issueKey)}
          >
            Export Pack
          </LoadingButton>
        )
      }
    ]
  }));

  const packsHead = {
    cells: [
      { key: 'issue', content: 'Scope / Issue', width: 14 },
      { key: 'title', content: 'Confluence Audit Evidence Pack', width: 38 },
      { key: 'framework', content: 'Profile', width: 10 },
      { key: 'score', content: 'Score', width: 10 },
      { key: 'space', content: 'Space', width: 14 },
      { key: 'link', content: 'Document', width: 14 }
    ]
  };

  const packsRows = (readiness?.recentPacks || []).map((pack) => ({
    key: `${pack.id}-${pack.createdAt}`,
    cells: [
      { key: `${pack.id}-issue`, content: <Strong>{pack.issueKey}</Strong> },
      { key: `${pack.id}-title`, content: <Text>{pack.title}</Text> },
      { key: `${pack.id}-fw`, content: <Lozenge>{pack.frameworkId}</Lozenge> },
      { key: `${pack.id}-score`, content: <Strong>{pack.score}%</Strong> },
      { key: `${pack.id}-space`, content: <Text>{pack.spaceName}</Text> },
      {
        key: `${pack.id}-link`,
        content: pack.url ? (
          <Link href={pack.url} openNewTab>
            Open Page
          </Link>
        ) : (
          <Text>ID: {pack.id}</Text>
        )
      }
    ]
  }));

  return (
    <Box xcss={pageWrapperStyle}>
      <Stack space="space.250">
        {/* Header Bar */}
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Stack space="space.050">
            <Heading as="h1">ComplianceGuard — Release Readiness Command Center</Heading>
            <Text>
              Build with context. Ship with confidence. Continuous audit readiness across Jira,
              Confluence, Rovo Agents, and Atlassian MCP.
            </Text>
          </Stack>
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Box xcss={selectBoxStyle}>
              <Select
                inputId="dashboard-project-select"
                options={projectOptions}
                value={selectedProjectOption}
                onChange={handleProjectChange}
              />
            </Box>
            <Box xcss={selectBoxStyle}>
              <Select
                inputId="dashboard-framework-select"
                options={frameworkOptions}
                value={selectedFrameworkOption}
                onChange={handleFrameworkChange}
              />
            </Box>
            <Button appearance="subtle" onClick={() => loadDashboard(selectedProject)} isDisabled={loading}>
              Rescan Release
            </Button>
            <LoadingButton
              appearance="primary"
              isLoading={exportingRelease}
              onClick={handleExportReleasePack}
            >
              Export Release Audit Pack
            </LoadingButton>
          </Inline>
        </Inline>

        {error && (
          <SectionMessage appearance="error" title="Scan Error">
            <Text>{error}</Text>
          </SectionMessage>
        )}

        {feedback && (
          <SectionMessage appearance="success" title="ComplianceGuard">
            <Stack space="space.050">
              <Text>{feedback}</Text>
              {createdReleasePack?.url && (
                <Link href={createdReleasePack.url} openNewTab>
                  Open Executive Release Audit Pack in Confluence
                </Link>
              )}
            </Stack>
          </SectionMessage>
        )}

        {/* Executive KPI Cards */}
        {readiness && (
          <Inline space="space.200" shouldWrap>
            <Box xcss={metricCardStyle}>
              <Stack space="space.100">
                <Text>Average Readiness Score</Text>
                <Heading as="h2">{readiness.averageScore}%</Heading>
                <ProgressBar
                  ariaLabel="Average release readiness score"
                  value={Math.min(Math.max(readiness.averageScore / 100, 0), 1)}
                  appearance={readiness.averageScore >= 85 ? 'success' : 'default'}
                />
              </Stack>
            </Box>

            <Box xcss={metricCardStyle}>
              <Stack space="space.100">
                <Text>Ready to Ship</Text>
                <Heading as="h2">{readiness.readyCount}</Heading>
                <Lozenge appearance="success" isBold>
                  AUDIT READY
                </Lozenge>
              </Stack>
            </Box>

            <Box xcss={metricCardStyle}>
              <Stack space="space.100">
                <Text>At Risk (Gaps Found)</Text>
                <Heading as="h2">{readiness.atRiskCount}</Heading>
                <Lozenge appearance="inprogress" isBold>
                  NEEDS EVIDENCE
                </Lozenge>
              </Stack>
            </Box>

            <Box xcss={metricCardStyle}>
              <Stack space="space.100">
                <Text>Blocked for Audit</Text>
                <Heading as="h2">{readiness.blockedCount}</Heading>
                <Lozenge appearance="removed" isBold>
                  BLOCKED
                </Lozenge>
              </Stack>
            </Box>
          </Inline>
        )}

        {/* Live Visual Compliance Analytics (DonutChart + HorizontalBarChart) */}
        {readiness && readiness.scannedCount > 0 && (
          <Inline space="space.200" shouldWrap>
            {verdictChartData.length > 0 && (
              <Box xcss={chartBoxStyle}>
                <DonutChart
                  title="Release Ship Verdict Breakdown"
                  subtitle={`${readiness.scannedCount} issues evaluated under ${readiness.framework.name}`}
                  data={verdictChartData}
                  colorAccessor="category"
                  labelAccessor="label"
                  valueAccessor="value"
                  colorPalette={[
                    { key: 'Ready to Ship', value: '#22A06B' },
                    { key: 'At Risk', value: '#F5CD47' },
                    { key: 'Blocked for Audit', value: '#E34935' }
                  ]}
                  height={260}
                  showMarkLabels={true}
                  showBorder={false}
                />
              </Box>
            )}
            {controlCoverageData.length > 0 && (
              <Box xcss={chartBoxStyle}>
                <HorizontalBarChart
                  title="Control Compliance Pass Rate (%)"
                  subtitle={`Live coverage across ${readiness.framework.id} controls`}
                  data={controlCoverageData}
                  xAccessor="control"
                  yAccessor="passRate"
                  height={260}
                  showBorder={false}
                />
              </Box>
            )}
          </Inline>
        )}

        {/* Systemic Compliance Gaps Banner */}
        {readiness?.topGaps?.length > 0 && (
          <SectionMessage
            appearance="warning"
            title="Top Systemic Compliance Blockers Across This Release"
          >
            <Stack space="space.050">
              {readiness.topGaps.map((gap) => (
                <Text key={gap.id}>
                  • <Code>{gap.code}</Code> <Strong>{gap.title}</Strong> — missing on{' '}
                  <Strong>{gap.count}</Strong> issue(s)
                </Text>
              ))}
            </Stack>
          </SectionMessage>
        )}

        {/* Main Dashboard Tabs */}
        <Tabs id="dashboard-main-tabs">
          <TabList>
            <Tab>Release Matrix ({readiness?.scannedCount || 0})</Tab>
            <Tab>Confluence Evidence Packs ({readiness?.recentPacks?.length || 0})</Tab>
            <Tab>Rovo Agent &amp; MCP Playbook</Tab>
          </TabList>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              {issuesRows.length > 0 ? (
                <DynamicTable head={issuesHead} rows={issuesRows} rowsPerPage={10} />
              ) : (
                <SectionMessage appearance="information" title="No Jira issues found in scope">
                  <Text>
                    Create or select a Jira project with issues to evaluate live compliance readiness.
                  </Text>
                </SectionMessage>
              )}
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              {packsRows.length > 0 ? (
                <DynamicTable head={packsHead} rows={packsRows} rowsPerPage={10} />
              ) : (
                <SectionMessage appearance="information" title="No Audit Evidence Packs published yet">
                  <Text>
                    Click &quot;Export Release Audit Pack&quot; above, &quot;Export Pack&quot; on any
                    issue, or ask ComplianceGuard Auditor in Rovo Chat.
                  </Text>
                </SectionMessage>
              )}
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.200">
                <Box xcss={infoBoxStyle}>
                  <Stack space="space.100">
                    <Heading as="h3">Rovo Agent: ComplianceGuard Auditor</Heading>
                    <Text>
                      Mention <Code>@ComplianceGuard Auditor</Code> inside Jira or Confluence Rovo Chat
                      to audit releases, create remediation tasks, log evidence, or publish Confluence
                      Audit Packs:
                    </Text>
                    <Text>• &quot;Check compliance readiness for issue MOBL-2&quot;</Text>
                    <Text>• &quot;Scan our project release for SOC 2 or HIPAA blockers&quot;</Text>
                    <Text>• &quot;Create remediation tasks for all missing controls on MOBL-2&quot;</Text>
                    <Text>• &quot;Publish an Executive Release Audit Pack in Confluence&quot;</Text>
                  </Stack>
                </Box>

                <Box xcss={infoBoxStyle}>
                  <Stack space="space.150">
                    <Heading as="h3">Atlassian MCP Server (rovo:mcp): Pre-Ship IDE Gate</Heading>
                    <Text>
                      ComplianceGuard registers 6 Forge MCP tools under Rovo tag <Code>cguard</Code>{' '}
                      via Atlassian&apos;s managed Rovo MCP Server (OAuth 2.1) for Cursor, VS Code,
                      Claude Code, and Windsurf:
                    </Text>
                    <Text>
                      • <Code>check-issue-compliance</Code> — Evaluates live Jira/Confluence/KVS context
                    </Text>
                    <Text>
                      • <Code>get-release-readiness</Code> — Scans release blockers &amp; control pass rates
                    </Text>
                    <Text>
                      • <Code>attach-compliance-evidence</Code> — Pushes CI/test/security proof from IDE
                    </Text>
                    <Text>
                      • <Code>create-remediation-tasks</Code> — Spins up linked Jira tasks for gaps
                    </Text>
                    <Text>
                      • <Code>generate-evidence-pack</Code> — Compiles single-issue Confluence Audit Pack
                    </Text>
                    <Text>
                      • <Code>generate-release-audit-pack</Code> — Compiles Executive Release Sign-Off Pack
                    </Text>
                    <CodeBlock language="json" text={MCP_CONFIG_SNIPPET} />
                  </Stack>
                </Box>
              </Stack>
            </Box>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ReleaseReadinessDashboard />
  </React.StrictMode>
);

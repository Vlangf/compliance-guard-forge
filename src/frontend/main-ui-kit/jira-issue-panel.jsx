import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  Code,
  CodeBlock,
  DynamicTable,
  Heading,
  Inline,
  Label,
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
  Tag,
  TagGroup,
  Text,
  TextArea,
  Textfield,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  padding: 'space.200',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width'
});

const selectBoxStyle = xcss({
  minWidth: '220px'
});

const subtleBoxStyle = xcss({
  backgroundColor: 'elevation.surface',
  padding: 'space.150',
  borderRadius: 'border.radius.100',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width'
});

function getReadinessAppearance(status) {
  if (status === 'READY') return 'success';
  if (status === 'AT_RISK') return 'inprogress';
  return 'removed';
}

function getSeverityAppearance(severity) {
  if (severity === 'critical') return 'removed';
  if (severity === 'high') return 'inprogress';
  return 'default';
}

function formatSourceLabel(source) {
  const labels = {
    'mcp-ide': 'MCP (IDE)',
    'rovo-agent': 'Rovo Agent',
    'jira-ui': 'Jira UI',
    'confluence-link': 'Confluence Spec',
    'pr-link': 'PR / Code Link',
    'jira-link': 'Jira Link',
    'jira-description': 'Description',
    'jira-comment': 'Comment',
    'jira-label': 'Label',
    'jira-subtask': 'Subtask',
    'jira-attachment': 'Attachment',
    'jira-text': 'Issue Context',
    'jira-metadata': 'Metadata',
    'segregation-of-duties': 'Owner != Reporter',
    missing: 'Missing'
  };
  return labels[source] || source;
}

const IssueCompliancePanel = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [creatingTasks, setCreatingTasks] = useState(false);
  const [switchingFramework, setSwitchingFramework] = useState(false);

  const [report, setReport] = useState(null);
  const [frameworks, setFrameworks] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [createdPack, setCreatedPack] = useState(null);
  const [remediationResult, setRemediationResult] = useState(null);

  // Evidence form state
  const [selectedControlId, setSelectedControlId] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [artifactUrl, setArtifactUrl] = useState('');
  const [verifiedBy, setVerifiedBy] = useState('');

  // Confluence space selector state
  const [selectedSpaceId, setSelectedSpaceId] = useState('');

  const loadCompliance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await invoke('getIssueCompliance');
      if (!res || !res.ok) {
        setError(res?.error || 'Could not load compliance report.');
        return;
      }
      setReport(res.report);
      setFrameworks(res.frameworks || []);
      setSpaces(res.spaces || []);

      if (res.spaces && res.spaces.length > 0 && !selectedSpaceId) {
        setSelectedSpaceId(String(res.spaces[0].id));
      }
      if (res.report?.gaps?.length > 0 && !selectedControlId) {
        setSelectedControlId(res.report.gaps[0].id);
      } else if (res.report?.controls?.length > 0 && !selectedControlId) {
        setSelectedControlId(res.report.controls[0].id);
      }
    } catch (err) {
      setError(err.message || 'Unexpected error while fetching compliance data.');
    } finally {
      setLoading(false);
    }
  }, [selectedControlId, selectedSpaceId]);

  useEffect(() => {
    loadCompliance();
  }, [loadCompliance]);

  const handleFrameworkChange = async (option) => {
    if (!option || !report) return;
    setSwitchingFramework(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await invoke('changeFramework', {
        projectKey: report.projectKey,
        frameworkId: option.value
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to switch framework.');
        return;
      }
      setReport(res.report);
      setFeedback(`Compliance profile switched to ${res.report.framework.name}.`);
    } catch (err) {
      setError(err.message || 'Failed to update compliance profile.');
    } finally {
      setSwitchingFramework(false);
    }
  };

  const handleAttachEvidence = async () => {
    if (!selectedControlId || !evidenceSummary.trim()) {
      setError('Select a control and enter a concise evidence summary.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await invoke('attachEvidence', {
        controlId: selectedControlId,
        summary: evidenceSummary.trim(),
        artifactUrl: artifactUrl.trim(),
        verifiedBy: verifiedBy.trim() || 'Release Engineer'
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to record evidence.');
        return;
      }
      setReport(res.report);
      setEvidenceSummary('');
      setArtifactUrl('');
      setFeedback(
        `Evidence recorded for ${selectedControlId}. Readiness Score is now ${res.report.score}% (${res.report.readinessLabel}).`
      );
      if (res.report.gaps.length > 0) {
        setSelectedControlId(res.report.gaps[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to attach compliance evidence.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateRemediationTasks = async () => {
    setCreatingTasks(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await invoke('createRemediationTasks');
      if (!res || !res.ok) {
        setError(res?.error || 'Failed to create linked remediation tasks.');
        return;
      }
      setRemediationResult(res);
      setFeedback(res.message);
      await loadCompliance();
    } catch (err) {
      setError(err.message || 'Failed to create remediation tasks.');
    } finally {
      setCreatingTasks(false);
    }
  };

  const handleGeneratePack = async () => {
    setGeneratingPack(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await invoke('generateEvidencePack', {
        spaceId: selectedSpaceId || null
      });
      if (!res || !res.ok) {
        setError(res?.error || 'Could not create Confluence Audit Evidence Pack.');
        return;
      }
      setCreatedPack(res.pack);
      setReport(res.report);
      setFeedback(`Audit Evidence Pack published to Confluence space "${res.pack.spaceName}".`);
    } catch (err) {
      setError(err.message || 'Failed to generate Confluence Evidence Pack.');
    } finally {
      setGeneratingPack(false);
    }
  };

  if (loading && !report) {
    return (
      <Stack space="space.150" alignInline="center">
        <Spinner size="medium" />
        <Text>Analyzing live Jira &amp; Confluence compliance context...</Text>
      </Stack>
    );
  }

  if (error && !report) {
    return (
      <SectionMessage appearance="error" title="ComplianceGuard could not inspect this issue">
        <Text>{error}</Text>
        <Button onClick={loadCompliance}>Retry Scan</Button>
      </SectionMessage>
    );
  }

  const frameworkOptions = frameworks.map((fw) => ({
    label: `${fw.shortLabel} (${fw.name})`,
    value: fw.id
  }));

  const currentFrameworkOption =
    frameworkOptions.find((o) => o.value === report?.framework?.id) || frameworkOptions[0];

  const controlOptions = (report?.controls || []).map((ctrl) => ({
    label: `${ctrl.passed ? '[PASS]' : '[GAP]'} ${ctrl.code} — ${ctrl.title}`,
    value: ctrl.id
  }));

  const selectedControlOption =
    controlOptions.find((o) => o.value === selectedControlId) || controlOptions[0];

  const spaceOptions = spaces.map((s) => ({
    label: `${s.name} (${s.key})`,
    value: String(s.id)
  }));

  const selectedSpaceOption =
    spaceOptions.find((o) => o.value === selectedSpaceId) || spaceOptions[0];

  const controlsHead = {
    cells: [
      { key: 'code', content: 'Control', width: 15 },
      { key: 'title', content: 'Requirement', width: 28 },
      { key: 'status', content: 'Status', width: 12 },
      { key: 'source', content: 'Signal Source', width: 15 },
      { key: 'details', content: 'Evidence / Gap Details', width: 30 }
    ]
  };

  const controlsRows = (report?.controls || []).map((ctrl) => ({
    key: ctrl.id,
    cells: [
      {
        key: `${ctrl.id}-code`,
        content: (
          <Stack space="space.050">
            <Code>{ctrl.code}</Code>
            <Lozenge appearance={getSeverityAppearance(ctrl.severity)}>{ctrl.severity}</Lozenge>
          </Stack>
        )
      },
      {
        key: `${ctrl.id}-title`,
        content: <Strong>{ctrl.title}</Strong>
      },
      {
        key: `${ctrl.id}-status`,
        content: (
          <Lozenge appearance={ctrl.passed ? 'success' : 'removed'} isBold>
            {ctrl.passed ? 'PASS' : 'GAP'}
          </Lozenge>
        )
      },
      {
        key: `${ctrl.id}-source`,
        content: (
          <Lozenge appearance={ctrl.evidenceSource === 'mcp-ide' ? 'new' : 'default'}>
            {formatSourceLabel(ctrl.evidenceSource)}
          </Lozenge>
        )
      },
      {
        key: `${ctrl.id}-details`,
        content: <Text>{ctrl.details}</Text>
      }
    ]
  }));

  const ideMcpPrompt = [
    `Check compliance for ${report.issueKey} via Atlassian MCP (tag: cguard).`,
    `If QA or rollback evidence is missing, attach our latest CI summary`,
    `with attach-compliance-evidence and re-verify ship readiness.`
  ].join('\n');

  return (
    <Stack space="space.200">
      {/* Top Header & Framework Selector */}
      <Inline spread="space-between" alignBlock="center" shouldWrap>
        <Inline space="space.100" alignBlock="center">
          <Heading as="h3">ComplianceGuard Passport</Heading>
          <Lozenge appearance={getReadinessAppearance(report.readinessStatus)} isBold>
            {report.readinessLabel}
          </Lozenge>
        </Inline>
        <Inline space="space.100" alignBlock="center">
          <Box xcss={selectBoxStyle}>
            <Select
              inputId="framework-select"
              options={frameworkOptions}
              value={currentFrameworkOption}
              isDisabled={switchingFramework}
              onChange={handleFrameworkChange}
            />
          </Box>
          <Button appearance="subtle" onClick={loadCompliance} isDisabled={loading}>
            Refresh
          </Button>
        </Inline>
      </Inline>

      {error && (
        <SectionMessage appearance="error" title="Action Error">
          <Text>{error}</Text>
        </SectionMessage>
      )}

      {feedback && (
        <SectionMessage appearance="success" title="Updated">
          <Text>{feedback}</Text>
        </SectionMessage>
      )}

      {/* Readiness Score Hero Card */}
      <Box xcss={cardStyle}>
        <Stack space="space.150">
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Stack space="space.050">
              <Text>
                <Strong>Compliance Readiness Score:</Strong> {report.score}% ({report.passedCount}/
                {report.totalCount} controls satisfied)
              </Text>
              <Text>
                Profile: <Strong>{report.framework.name}</Strong> ({report.framework.industry})
              </Text>
            </Stack>
            <Inline space="space.100" alignBlock="center">
              <Text>Critical Gaps:</Text>
              <Badge appearance={report.failedCriticalCount > 0 ? 'important' : 'added'}>
                {report.failedCriticalCount}
              </Badge>
            </Inline>
          </Inline>

          <ProgressBar
            ariaLabel="Compliance readiness score"
            value={Math.min(Math.max((report.score || 0) / 100, 0), 1)}
            appearance={report.readinessStatus === 'READY' ? 'success' : 'default'}
          />

          <TagGroup>
            <Tag
              text={`Confluence Specs: ${report.contextSummary.confluenceLinks.length}`}
              color={report.contextSummary.confluenceLinks.length > 0 ? 'greenLight' : 'greyLight'}
            />
            <Tag
              text={`PR / Code Links: ${report.contextSummary.codeLinks.length}`}
              color={report.contextSummary.codeLinks.length > 0 ? 'blueLight' : 'greyLight'}
            />
            <Tag text={`Subtasks: ${report.contextSummary.subtaskCount}`} color="standard" />
            <Tag
              text={`Audit Evidence Log: ${report.contextSummary.recordedEvidenceCount}`}
              color={report.contextSummary.recordedEvidenceCount > 0 ? 'purpleLight' : 'greyLight'}
            />
          </TagGroup>
        </Stack>
      </Box>

      {/* Tabbed Controls, Evidence Recorder, and Confluence Evidence Pack / MCP Info */}
      <Tabs id="compliance-panel-tabs">
        <TabList>
          <Tab>Controls ({report.passedCount}/{report.totalCount})</Tab>
          <Tab>Attach Evidence</Tab>
          <Tab>Audit Pack &amp; MCP Gate</Tab>
        </TabList>

        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Stack space="space.150">
              {report.gaps.length > 0 ? (
                <SectionMessage
                  appearance="warning"
                  title={`${report.gaps.length} compliance gap(s) remaining before ship`}
                >
                  <Stack space="space.100">
                    <Text>
                      Top priority: <Strong>{report.gaps[0].code}</Strong> — {report.gaps[0].remediation}
                    </Text>
                    <Inline space="space.100">
                      <LoadingButton
                        appearance="default"
                        isLoading={creatingTasks}
                        onClick={handleCreateRemediationTasks}
                      >
                        Auto-Create Linked Remediation Tasks ({report.gaps.length})
                      </LoadingButton>
                    </Inline>
                  </Stack>
                </SectionMessage>
              ) : (
                <SectionMessage
                  appearance="success"
                  title="All controls satisfied — Ready to Ship with Confidence"
                >
                  <Text>
                    Every required control for {report.framework.name} has verifiable evidence. You can
                    now publish the Confluence Audit Evidence Pack.
                  </Text>
                </SectionMessage>
              )}

              {remediationResult?.createdTasks?.length > 0 && (
                <SectionMessage appearance="information" title="Linked Remediation Tasks Created">
                  <Stack space="space.050">
                    {remediationResult.createdTasks.map((t) => (
                      <Text key={t.key}>
                        • <Code>{t.key}</Code> — {t.title} ({t.code})
                      </Text>
                    ))}
                  </Stack>
                </SectionMessage>
              )}

              <DynamicTable head={controlsHead} rows={controlsRows} />

              {report.evidenceRecords?.length > 0 && (
                <Box xcss={subtleBoxStyle}>
                  <Stack space="space.100">
                    <Heading as="h4">
                      Immutable Audit Evidence Trail ({report.evidenceRecords.length})
                    </Heading>
                    {report.evidenceRecords.slice(0, 5).map((ev) => (
                      <Text key={ev.id}>
                        • <Code>{ev.controlId}</Code> [{formatSourceLabel(ev.source)}] — {ev.summary}{' '}
                        ({ev.verifiedBy})
                      </Text>
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Stack space="space.150">
              <Text>
                Record verified compliance evidence directly into Forge Storage and append an immutable
                audit trail comment onto <Strong>{report.issueKey}</Strong>.
              </Text>

              <Stack space="space.050">
                <Label labelFor="control-select">Target Compliance Control</Label>
                <Select
                  inputId="control-select"
                  options={controlOptions}
                  value={selectedControlOption}
                  onChange={(opt) => opt && setSelectedControlId(opt.value)}
                />
              </Stack>

              <Stack space="space.050">
                <Label labelFor="evidence-summary">Evidence Summary</Label>
                <TextArea
                  id="evidence-summary"
                  placeholder="e.g., 142 unit & integration tests passed in CI run #884; zero SAST vulnerabilities found."
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                />
              </Stack>

              <Stack space="space.050">
                <Label labelFor="artifact-url">Artifact / PR / CI URL (optional)</Label>
                <Textfield
                  id="artifact-url"
                  placeholder="https://bitbucket.org/org/repo/pipelines/results/884"
                  value={artifactUrl}
                  onChange={(e) => setArtifactUrl(e.target.value)}
                />
              </Stack>

              <Stack space="space.050">
                <Label labelFor="verified-by">Verified By (optional)</Label>
                <Textfield
                  id="verified-by"
                  placeholder="e.g., Jane Doe (Security Lead)"
                  value={verifiedBy}
                  onChange={(e) => setVerifiedBy(e.target.value)}
                />
              </Stack>

              <Inline space="space.100">
                <LoadingButton
                  appearance="primary"
                  isLoading={submitting}
                  onClick={handleAttachEvidence}
                >
                  Record Verified Evidence
                </LoadingButton>
              </Inline>
            </Stack>
          </Box>
        </TabPanel>

        <TabPanel>
          <Box paddingBlockStart="space.150">
            <Stack space="space.200">
              <Box xcss={subtleBoxStyle}>
                <Stack space="space.150">
                  <Heading as="h4">Export Confluence Audit Evidence Pack</Heading>
                  <Text>
                    Generate a formatted, auditor-ready Confluence page capturing live Jira context,
                    the full control traceability matrix, and all UI/Rovo/MCP evidence timestamps.
                  </Text>

                  {spaceOptions.length > 0 ? (
                    <Stack space="space.050">
                      <Label labelFor="confluence-space-select">Target Confluence Space</Label>
                      <Select
                        inputId="confluence-space-select"
                        options={spaceOptions}
                        value={selectedSpaceOption}
                        onChange={(opt) => opt && setSelectedSpaceId(opt.value)}
                      />
                    </Stack>
                  ) : (
                    <SectionMessage appearance="information" title="Confluence Space Auto-Detect">
                      <Text>
                        No Confluence space list returned yet. Ensure Confluence is active on this site
                        with at least one space before exporting.
                      </Text>
                    </SectionMessage>
                  )}

                  <Inline space="space.100" alignBlock="center">
                    <LoadingButton
                      appearance="primary"
                      isLoading={generatingPack}
                      onClick={handleGeneratePack}
                    >
                      Generate Confluence Evidence Pack
                    </LoadingButton>
                  </Inline>

                  {createdPack && (
                    <SectionMessage appearance="success" title="Audit Evidence Pack Created">
                      <Stack space="space.050">
                        <Text>
                          <Strong>{createdPack.title}</Strong>
                        </Text>
                        {createdPack.url ? (
                          <Link href={createdPack.url} openNewTab>
                            Open Audit Evidence Pack in Confluence
                          </Link>
                        ) : (
                          <Text>Created Page ID: {createdPack.id}</Text>
                        )}
                      </Stack>
                    </SectionMessage>
                  )}
                </Stack>
              </Box>

              <Box xcss={subtleBoxStyle}>
                <Stack space="space.100">
                  <Heading as="h4">Atlassian MCP Pre-Ship Gate (IDE Integration)</Heading>
                  <Text>
                    Connect your IDE (VS Code, Cursor, Claude Code) to Atlassian Rovo MCP at{' '}
                    <Code>https://mcp.atlassian.com/v2/mcp</Code> to run ComplianceGuard tools (tag:{' '}
                    <Code>cguard</Code>) before merging:
                  </Text>
                  <Text>
                    • <Code>check-issue-compliance</Code> • <Code>attach-compliance-evidence</Code> •{' '}
                    <Code>create-remediation-tasks</Code> • <Code>generate-evidence-pack</Code>
                  </Text>
                  <CodeBlock language="text" text={ideMcpPrompt} />
                </Stack>
              </Box>
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <IssueCompliancePanel />
  </React.StrictMode>
);

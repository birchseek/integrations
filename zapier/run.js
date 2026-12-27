export const GATES = {
  topic_approval: 'Topic',
  brief_approval: 'Brief',
  draft_review: 'Draft',
  publish_approval: 'Publish',
};

/** The answer of a call that starts or changes a run, as one flat object with a link. */
export function describeRun({ run, next_action: next }) {
  return {
    id: run.id,
    project_id: run.project_id,
    article_id: run.article_id,
    status: run.status,
    next_action: next.kind,
    next_action_reason: next.reason,
    created_at: run.created_at,
    url: runUrl(run),
  };
}

export function runUrl(run) {
  return `https://birchseek.com/app/pipeline?project=${run.project_id}&run=${run.id}`;
}

export const RUN_SAMPLE = {
  id: '0199f0c8-1111-7000-8000-000000000003',
  project_id: '0199f0c8-1111-7000-8000-000000000001',
  article_id: '0199f0c8-1111-7000-8000-000000000002',
  status: 'running',
  next_action: 'wait',
  next_action_reason: "Step 'research' is running.",
  created_at: '2026-12-01T09:00:00Z',
  url: 'https://birchseek.com/app/pipeline?project=0199f0c8-1111-7000-8000-000000000001&run=0199f0c8-1111-7000-8000-000000000003',
};

export const RUN_FIELDS = [
  { key: 'id', label: 'Run ID' },
  { key: 'project_id', label: 'Project ID' },
  { key: 'article_id', label: 'Article ID' },
  { key: 'status', label: 'Run Status' },
  { key: 'next_action', label: 'Next Action' },
  { key: 'next_action_reason', label: 'Next Action Reason' },
  { key: 'created_at', label: 'Started At', type: 'datetime' },
  { key: 'url', label: 'Run URL' },
];

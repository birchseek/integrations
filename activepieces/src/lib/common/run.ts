import type { OutputSchemaField } from '@activepieces/pieces-framework';

export type Run = {
  id: string;
  project_id: string;
  article_id: string | null;
  status: string;
  current_step: string | null;
  created_at: string;
};

export type NextAction = { kind: string; reason: string; step_id?: string };

export type RunAnswer = { run: Run; next_action: NextAction };

const GATES = {
  topic_approval: 'Topic',
  brief_approval: 'Brief',
  draft_review: 'Draft',
  publish_approval: 'Publish',
};

export const GATE_OPTIONS = Object.entries(GATES).map(([value, label]) => ({ value, label }));

export function gateName(step: string | null): string {
  return GATE_OPTIONS.find(({ value }) => value === step)?.label ?? step ?? 'Unknown';
}

export function runUrl({ project_id, id }: Run): string {
  return `https://birchseek.com/app/pipeline?project=${project_id}&run=${id}`;
}

/** The answer of a call that starts or changes a run, as one flat object with a link. */
export function describeRun({ run, next_action: next }: RunAnswer) {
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

export const RUN_FIELDS: OutputSchemaField[] = [
  { key: 'id', label: 'Run ID' },
  { key: 'project_id', label: 'Project ID' },
  { key: 'article_id', label: 'Article ID' },
  { key: 'status', label: 'Run Status' },
  { key: 'next_action', label: 'Next Action' },
  { key: 'next_action_reason', label: 'Next Action Reason' },
  { key: 'created_at', label: 'Started At', format: 'datetime' },
  { key: 'url', label: 'Run URL', format: 'url' },
];

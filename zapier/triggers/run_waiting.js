import { get } from '../client.js';
import { PROJECT } from '../fields.js';
import { GATES, runUrl } from '../run.js';

const CACHE_SECONDS = 600;

/**
 * The runs of a project that wait at a gate. The step names the wait: after a rejection, the same
 * gate opens again with a new step.
 */
export async function waitingRuns(z, projectId) {
  const query = { status: 'awaiting_approval', limit: 100 };
  const { runs } = await get(z, `/projects/${projectId}/runs`, query);
  return await Promise.all(runs.map((run) => describeWait(z, run)));
}

async function describeWait(z, run) {
  // A poll each minute for each waiting run would use up the token's calls.
  const cacheKey = `wait:${run.id}:${run.current_step}`;
  const known = await z.cache.get(cacheKey);
  if (known) return known;

  const { next_action: next } = await get(z, `/runs/${run.id}`);
  const article = run.article_id ? (await get(z, `/articles/${run.article_id}`)).article : null;
  const wait = {
    id: next.step_id ?? `${run.id}:${run.current_step}`,
    run_id: run.id,
    project_id: run.project_id,
    article_id: run.article_id,
    gate: run.current_step,
    gate_name: GATES[run.current_step] ?? run.current_step,
    title: article?.title ?? article?.primary_keyword ?? 'New article',
    next_action: next.kind,
    next_action_reason: next.reason,
    started_at: run.created_at,
    url: runUrl(run),
  };
  await z.cache.set(cacheKey, wait, CACHE_SECONDS);
  return wait;
}

export default {
  key: 'run_waiting',
  noun: 'Approval',
  display: {
    label: 'New Approval Request',
    description: 'Triggers when an article waits for the approval of its topic, brief, draft or publishing.',
  },
  operation: {
    type: 'polling',
    inputFields: [
      PROJECT,
      {
        key: 'gate',
        label: 'Gate',
        type: 'string',
        choices: GATES,
        helpText: 'Leave empty for all gates.',
      },
    ],
    perform: async (z, { inputData }) => {
      const waits = await waitingRuns(z, inputData.project_id);
      return waits.filter((wait) => !inputData.gate || wait.gate === inputData.gate);
    },
    sample: {
      id: '0199f0c8-1111-7000-8000-000000000006',
      run_id: '0199f0c8-1111-7000-8000-000000000003',
      project_id: '0199f0c8-1111-7000-8000-000000000001',
      article_id: '0199f0c8-1111-7000-8000-000000000002',
      gate: 'brief_approval',
      gate_name: 'Brief',
      title: 'The best CRM for plumbers',
      next_action: 'approve_gate',
      next_action_reason: 'The brief is ready. Approve it, or supply an edited plan.',
      started_at: '2026-12-01T09:00:00Z',
      url: 'https://birchseek.com/app/pipeline?project=0199f0c8-1111-7000-8000-000000000001&run=0199f0c8-1111-7000-8000-000000000003',
    },
    outputFields: [
      { key: 'id', label: 'Approval ID' },
      { key: 'run_id', label: 'Run ID' },
      { key: 'project_id', label: 'Project ID' },
      { key: 'article_id', label: 'Article ID' },
      { key: 'gate', label: 'Gate Key' },
      { key: 'gate_name', label: 'Gate' },
      { key: 'title', label: 'Title' },
      { key: 'next_action', label: 'Next Action' },
      { key: 'next_action_reason', label: 'Next Action Reason' },
      { key: 'started_at', label: 'Started At', type: 'datetime' },
      { key: 'url', label: 'Run URL' },
    ],
  },
};

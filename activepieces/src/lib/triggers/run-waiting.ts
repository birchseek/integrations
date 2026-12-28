import { createTrigger, Property, TriggerStrategy } from '@activepieces/pieces-framework';

import { birchseekAuth } from '../common/auth';
import { projectId } from '../common/props';
import { GATE_OPTIONS } from '../common/run';
import { describeWait, readWait, waitingRuns } from '../common/waiting';

const SEEN = 'seen_waits';
const TEST_ITEMS = 5;

type Props = { project_id: string; gate?: string };

async function openWaits(token: string, { project_id, gate }: Props) {
  const runs = await waitingRuns(token, project_id, gate);
  return await Promise.all(runs.map((run) => readWait(token, run)));
}

export const runWaiting = createTrigger({
  auth: birchseekAuth,
  name: 'run_waiting',
  displayName: 'New Approval Request',
  description: 'Triggers when an article waits for the approval of its topic, brief, draft or publishing.',
  aiMetadata: {
    description:
      'Starts a flow when a BirchSeek run waits at a gate: topic, brief, draft or publish. Gives the run ID and the gate that Approve Article Step needs.',
  },
  outputSchema: {
    fields: [
      { key: 'id', label: 'Approval ID' },
      { key: 'run_id', label: 'Run ID' },
      { key: 'project_id', label: 'Project ID' },
      { key: 'article_id', label: 'Article ID' },
      { key: 'gate', label: 'Gate Key' },
      { key: 'gate_name', label: 'Gate' },
      { key: 'title', label: 'Title' },
      { key: 'next_action', label: 'Next Action' },
      { key: 'next_action_reason', label: 'Next Action Reason' },
      { key: 'started_at', label: 'Started At', format: 'datetime' },
      { key: 'url', label: 'Run URL', format: 'url' },
    ],
  },
  type: TriggerStrategy.POLLING,
  props: {
    project_id: projectId,
    gate: Property.StaticDropdown({
      displayName: 'Gate',
      description: 'Leave empty for all gates.',
      required: false,
      options: { options: GATE_OPTIONS },
    }),
  },
  sampleData: {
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
  onEnable: async ({ auth, propsValue, store }) => {
    const waits = await openWaits(auth.secret_text, propsValue);
    await store.put(SEEN, waits.map(({ id }) => id));
  },
  onDisable: async ({ store }) => await store.delete(SEEN),
  run: async ({ auth, propsValue, store }) => {
    const seen = new Set(await store.get<string[]>(SEEN));
    const waits = await openWaits(auth.secret_text, propsValue);
    const fresh = waits.filter(({ id }) => !seen.has(id));
    const items = await Promise.all(fresh.map((wait) => describeWait(auth.secret_text, wait)));
    await store.put(SEEN, waits.map(({ id }) => id));
    return items;
  },
  test: async ({ auth, propsValue }) => {
    const waits = await openWaits(auth.secret_text, propsValue);
    return await Promise.all(waits.slice(0, TEST_ITEMS).map((wait) => describeWait(auth.secret_text, wait)));
  },
});

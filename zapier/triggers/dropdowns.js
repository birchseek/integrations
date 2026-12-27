// Hidden triggers: Zapier fills a dropdown from a trigger.

import { get } from '../client.js';
import { waitingRuns } from './run_waiting.js';

const PAGE_SIZE = 100;

const dropdown = (key, noun, perform, operation = {}) => ({
  key,
  noun,
  display: { label: `List of ${noun}s`, description: 'Fills a dropdown.', hidden: true },
  operation: { type: 'polling', perform, sample: { id: '1', name: noun }, ...operation },
});

export const projectList = dropdown('project_list', 'Project', async (z) => {
  const { projects } = await get(z, '/projects');
  return projects.map(({ id, name, domain }) => ({ id, name: `${name} (${domain})` }));
});

export const connectorList = dropdown('connector_list', 'Connector', async (z, { inputData }) => {
  if (!inputData.project_id) return [];
  const { connectors } = await get(z, `/projects/${inputData.project_id}/connectors`);
  // The publish gate refuses a connector whose last test failed.
  return connectors.filter(({ status }) => status === 'ok').map(({ id, name }) => ({ id, name }));
});

export const keywordList = dropdown(
  'keyword_list',
  'Keyword',
  async (z, { inputData, meta }) => {
    if (!inputData.project_id) return [];
    const cursor = meta.page > 0 ? await z.cursor.get() : undefined;
    if (meta.page > 0 && !cursor) return [];
    const page = await get(z, `/projects/${inputData.project_id}/keywords`, {
      limit: PAGE_SIZE,
      ...(cursor && { cursor }),
    });
    await z.cursor.set(page.next_cursor ?? '');
    return page.opportunities
      .filter((keyword) => keyword.agent_selectable && !keyword.article_id)
      .map(({ id, phrase }) => ({ id, name: phrase }));
  },
  { canPaginate: true },
);

export const waitingRunList = dropdown('waiting_run_list', 'Run', async (z, { inputData }) => {
  if (!inputData.project_id) return [];
  const waits = await waitingRuns(z, inputData.project_id);
  return waits.map((wait) => ({ id: wait.run_id, name: `${wait.gate_name}: ${wait.title}` }));
});

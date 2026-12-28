import { type DropdownState, Property } from '@activepieces/pieces-framework';

import { birchseekAuth } from './auth';
import { get, getAll } from './client';
import { gateName } from './run';
import { waitingRuns, waitTitle } from './waiting';

export type Project = {
  id: string;
  name: string;
  domain: string;
  site_base_url: string;
  language: string;
  role: string;
};

type Keyword = { id: string; phrase: string | null; agent_selectable: boolean; article_id: string | null };
type Connector = { id: string; name: string; status: string };

const closed = (placeholder: string): DropdownState<string> => ({ disabled: true, options: [], placeholder });

async function load(options: () => Promise<DropdownState<string>['options']>): Promise<DropdownState<string>> {
  try {
    return { disabled: false, options: await options() };
  } catch (error) {
    return closed(error instanceof Error ? error.message : 'BirchSeek did not answer.');
  }
}

export async function listProjects(token: string): Promise<Project[]> {
  return (await get<{ projects: Project[] }>(token, '/projects')).projects;
}

/** Only keywords that can start an article. */
export async function keywordOptions(token: string, projectId: string) {
  const path = `/projects/${projectId}/keywords`;
  const keywords = await getAll<'opportunities', Keyword>(token, path, 'opportunities');
  return keywords
    .filter((keyword) => keyword.agent_selectable && !keyword.article_id)
    .map(({ id, phrase }) => ({ value: id, label: phrase ?? id }));
}

/** The publish gate refuses a connector whose last test failed. */
export async function connectorOptions(token: string, projectId: string) {
  const { connectors } = await get<{ connectors: Connector[] }>(token, `/projects/${projectId}/connectors`);
  return connectors.filter(({ status }) => status === 'ok').map(({ id, name }) => ({ value: id, label: name }));
}

export const projectId = Property.Dropdown({
  auth: birchseekAuth,
  displayName: 'Project',
  required: true,
  refreshers: [],
  options: async ({ auth }) => {
    if (!auth) return closed('Connect your BirchSeek account first.');
    return await load(async () => {
      const projects = await listProjects(auth.secret_text);
      return projects.map(({ id, name, domain }) => ({ value: id, label: `${name} (${domain})` }));
    });
  },
});

export const keywordId = Property.Dropdown({
  auth: birchseekAuth,
  displayName: 'Keyword',
  description: 'A keyword from the list of the project, in place of a topic.',
  required: false,
  refreshers: ['project_id'],
  options: async ({ auth, project_id: project }) => {
    if (!auth || typeof project !== 'string') return closed('Select a project first.');
    return await load(() => keywordOptions(auth.secret_text, project));
  },
});

export const waitingRunId = Property.Dropdown({
  auth: birchseekAuth,
  displayName: 'Run',
  description: 'Use the Run ID from the trigger New Approval Request.',
  required: true,
  refreshers: ['project_id'],
  options: async ({ auth, project_id: project }) => {
    if (!auth || typeof project !== 'string') return closed('Select a project first.');
    const token = auth.secret_text;
    return await load(async () => {
      const runs = await waitingRuns(token, project);
      const label = async (run: (typeof runs)[number]) =>
        `${gateName(run.current_step)}: ${await waitTitle(token, run)}`;
      return await Promise.all(runs.map(async (run) => ({ value: run.id, label: await label(run) })));
    });
  },
});

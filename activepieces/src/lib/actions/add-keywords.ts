import { createAction, Property } from '@activepieces/pieces-framework';

import { birchseekAuth } from '../common/auth';
import { post } from '../common/client';
import { projectId } from '../common/props';

type Added = { added: number; credits: number; skipped: { phrase: string; reason: string }[] };

export const addKeywords = createAction({
  auth: birchseekAuth,
  name: 'add_keywords',
  displayName: 'Add Keywords',
  description: 'Adds keywords to the list of a project. This costs 1 credit for each started 50 new keywords.',
  aiMetadata: {
    description:
      'Adds up to 500 keywords to the keyword list of a BirchSeek project, for later articles. Costs 1 credit for each started 50 new keywords. Keywords that are in the list are skipped and cost nothing, so a repeat is safe.',
    idempotent: true,
  },
  outputSchema: {
    fields: [
      { key: 'project_id', label: 'Project ID' },
      { key: 'added', label: 'Keywords Added', format: 'number' },
      { key: 'credits', label: 'Credits Charged', format: 'number' },
      {
        key: 'skipped',
        label: 'Skipped Keywords',
        labelKey: 'phrase',
        listItems: [
          { key: 'phrase', label: 'Keyword' },
          { key: 'reason', label: 'Reason' },
        ],
      },
    ],
  },
  props: {
    project_id: projectId,
    phrases: Property.Array({
      displayName: 'Keywords',
      description: 'At most 500. Keywords that are in the list are skipped and cost nothing.',
      required: true,
    }),
  },
  async run({ auth, propsValue: { project_id: project, phrases: entered } }) {
    const phrases = entered.map((phrase) => String(phrase).trim()).filter(Boolean);
    if (phrases.length === 0) throw new Error('Enter one or more keywords.');
    const answer = await post<Added>(auth.secret_text, `/projects/${project}/keywords`, { phrases });
    const { added, credits, skipped } = answer;
    return { project_id: project, added, credits, skipped };
  },
});

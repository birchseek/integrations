import { post } from '../client.js';
import { PROJECT } from '../fields.js';

export default {
  key: 'add_keywords',
  noun: 'Keyword',
  display: {
    label: 'Add Keywords',
    description: 'Adds keywords to the list of a project. This costs 1 credit for each started 50 new keywords.',
  },
  operation: {
    inputFields: [
      PROJECT,
      {
        key: 'phrases',
        label: 'Keywords',
        type: 'string',
        required: true,
        list: true,
        placeholder: 'crm for plumbers',
        helpText: 'At most 500. Keywords that are in the list are skipped and cost nothing.',
      },
    ],
    perform: async (z, { inputData }) => {
      const phrases = inputData.phrases.map((phrase) => phrase.trim()).filter(Boolean);
      const path = `/projects/${inputData.project_id}/keywords`;
      const { added, credits, skipped } = await post(z, path, { phrases });
      return { id: inputData.project_id, added, credits, skipped };
    },
    sample: {
      id: '0199f0c8-1111-7000-8000-000000000001',
      added: 1,
      credits: 1,
      skipped: [{ phrase: 'crm', reason: 'listed' }],
    },
    outputFields: [
      { key: 'id', label: 'Project ID' },
      { key: 'added', label: 'Keywords Added', type: 'integer' },
      { key: 'credits', label: 'Credits Charged', type: 'integer' },
      { key: 'skipped[]phrase', label: 'Skipped Keyword' },
      { key: 'skipped[]reason', label: 'Skipped Reason' },
    ],
  },
};

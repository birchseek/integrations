import { post } from '../client.js';
import { PROJECT } from '../fields.js';
import { describeRun, RUN_FIELDS, RUN_SAMPLE } from '../run.js';

async function perform(z, { inputData }) {
  const { project_id: projectId, unique_key: uniqueKey, ...fields } = inputData;
  if (!fields.topic === !fields.opportunity_id) {
    throw new z.errors.Error('Enter a topic or select a keyword, not both.', 'InvalidInput', 400);
  }
  const body = Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined && value !== ''),
  );
  const headers = uniqueKey ? { 'Idempotency-Key': uniqueKey } : {};
  return describeRun(await post(z, `/projects/${projectId}/runs`, body, headers));
}

export default {
  key: 'start_article',
  noun: 'Article',
  display: {
    label: 'Start Article',
    description: 'Starts the research and writing of an article. This costs credits.',
  },
  operation: {
    inputFields: [
      PROJECT,
      {
        key: 'topic',
        label: 'Topic',
        type: 'string',
        placeholder: 'crm for plumbers',
        helpText: 'What the article is about. Enter a topic or select a keyword.',
      },
      {
        key: 'opportunity_id',
        label: 'Keyword',
        type: 'string',
        dynamic: 'keyword_list.id.name',
        helpText: 'A keyword from the list of the project, in place of a topic.',
      },
      {
        key: 'title_override',
        label: 'Title',
        type: 'string',
        helpText: 'Leave empty and BirchSeek writes the title.',
      },
      {
        key: 'instructions',
        label: 'Instructions',
        type: 'text',
        helpText: 'For this article only, 2,000 characters at most.',
      },
      {
        key: 'reference_url',
        label: 'Reference URL',
        type: 'string',
        helpText: 'A page whose structure and tone the brief follows.',
      },
      {
        key: 'ai_images',
        label: 'AI images',
        type: 'boolean',
        helpText: 'Select false for an article with no AI images.',
      },
      {
        key: 'unique_key',
        label: 'Unique key',
        type: 'string',
        helpText:
          'A value that is different for each article, for example the ID of a row. If the Zap runs again with the same value, you get the first run and pay once.',
      },
    ],
    perform,
    sample: RUN_SAMPLE,
    outputFields: RUN_FIELDS,
  },
};

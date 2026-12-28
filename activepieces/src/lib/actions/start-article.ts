import { createAction, Property } from '@activepieces/pieces-framework';

import { birchseekAuth } from '../common/auth';
import { post } from '../common/client';
import { keywordId, projectId } from '../common/props';
import { describeRun, RUN_FIELDS, RunAnswer } from '../common/run';

export const startArticle = createAction({
  auth: birchseekAuth,
  name: 'start_article',
  displayName: 'Start Article',
  description: 'Starts the research and writing of an article. This costs credits.',
  aiMetadata: {
    description:
      'Starts the research and writing of one SEO article in a BirchSeek project, from a topic or from a keyword of the project. It costs credits. The run then waits for approvals (Approve Article Step). Repeating the call starts a second article, except with the same unique key.',
    idempotent: false,
  },
  outputSchema: { fields: RUN_FIELDS },
  // A second try can start and charge a second article.
  errorHandlingOptions: { retryOnFailure: { defaultValue: false }, continueOnFailure: {} },
  props: {
    project_id: projectId,
    topic: Property.ShortText({
      displayName: 'Topic',
      description: 'What the article is about, for example "crm for plumbers". Enter a topic or select a keyword.',
      required: false,
    }),
    opportunity_id: keywordId,
    title_override: Property.ShortText({
      displayName: 'Title',
      description: 'Leave empty and BirchSeek writes the title.',
      required: false,
    }),
    instructions: Property.LongText({
      displayName: 'Instructions',
      description: 'For this article only, 2,000 characters at most.',
      required: false,
    }),
    reference_url: Property.ShortText({
      displayName: 'Reference URL',
      description: 'A page whose structure and tone the brief follows.',
      required: false,
    }),
    ai_images: Property.Checkbox({ displayName: 'AI Images', required: false, defaultValue: true }),
    unique_key: Property.ShortText({
      displayName: 'Unique Key',
      description:
        'A value that is different for each article, for example the ID of a row. If the flow runs again with the same value, you get the first run and pay once.',
      required: false,
    }),
  },
  async run({ auth, propsValue }) {
    const { project_id: project, unique_key: uniqueKey } = propsValue;
    const { topic, opportunity_id, title_override, instructions, reference_url, ai_images } = propsValue;
    // By name: at run time, propsValue also has the token.
    const fields = { topic, opportunity_id, title_override, instructions, reference_url, ai_images };
    if (!fields.topic === !fields.opportunity_id) {
      throw new Error('Enter a topic or select a keyword, not both.');
    }
    const filled = Object.entries(fields).filter(([, value]) => value !== undefined && value !== null && value !== '');
    const headers = uniqueKey ? { 'Idempotency-Key': uniqueKey } : undefined;
    const path = `/projects/${project}/runs`;
    return describeRun(await post<RunAnswer>(auth.secret_text, path, Object.fromEntries(filled), headers));
  },
});

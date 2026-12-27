import { ARTICLE_FIELDS, ARTICLE_SAMPLE, describeArticle } from '../article.js';
import { get } from '../client.js';
import { PROJECT } from '../fields.js';

async function perform(z, { inputData }) {
  const { articles } = await get(z, `/projects/${inputData.project_id}/articles`, {
    search: inputData.text,
    limit: 1,
    ...(inputData.status && { status: inputData.status }),
  });
  if (articles.length === 0) return [];
  const { article, body } = await get(z, `/articles/${articles[0].id}`, { include_body: true });
  return [
    {
      ...describeArticle(article),
      status: article.status,
      meta_title: article.meta_title,
      meta_description: article.meta_description,
      html: body?.html ?? null,
      markdown: body?.markdown ?? null,
    },
  ];
}

export default {
  key: 'find_article',
  noun: 'Article',
  display: {
    label: 'Find Article',
    description: 'Finds the newest article with a text in its title, keyword or slug, and gets its text.',
  },
  operation: {
    inputFields: [
      PROJECT,
      {
        key: 'text',
        label: 'Title, keyword or slug',
        type: 'string',
        required: true,
        placeholder: 'crm for plumbers',
      },
      {
        key: 'status',
        label: 'Status',
        type: 'string',
        choices: {
          draft: 'Draft',
          scheduled: 'Scheduled',
          published: 'Published',
          failed: 'Failed',
          archived: 'Archived',
        },
        helpText: 'Leave empty for all.',
      },
    ],
    perform,
    sample: {
      ...ARTICLE_SAMPLE,
      status: 'published',
      meta_title: 'Best CRM for Plumbers',
      meta_description: 'Six CRMs for plumbing firms, with prices.',
      html: '<h2>What a CRM does</h2>\n<p>Text.</p>\n',
      markdown: '## What a CRM does\n\nText.',
    },
    outputFields: [
      ...ARTICLE_FIELDS,
      { key: 'status', label: 'Status' },
      { key: 'meta_title', label: 'SEO Title' },
      { key: 'meta_description', label: 'SEO Description' },
      { key: 'html', label: 'HTML' },
      { key: 'markdown', label: 'Markdown' },
    ],
  },
};

import { ARTICLE_FIELDS, ARTICLE_SAMPLE, describeArticle } from '../article.js';
import { get, getAll } from '../client.js';
import { PROJECT } from '../fields.js';

const DAYS = 7;

async function perform(z, { inputData, meta }) {
  const path = `/projects/${inputData.project_id}/articles`;
  const published = { status: 'published' };
  if (meta.isLoadingSample) {
    const { articles } = await get(z, path, { ...published, limit: 3 });
    return articles.map(describeArticle);
  }
  // The list has the newest start first. The days find an old article that was published now.
  const from = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
  const recent = { ...published, date_field: 'published', from };
  const articles = await getAll(z, path, 'articles', recent);
  return articles
    .map(describeArticle)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}

export default {
  key: 'article_published',
  noun: 'Article',
  display: {
    label: 'New Published Article',
    description: 'Triggers when an article is published on your site.',
  },
  operation: {
    type: 'polling',
    inputFields: [PROJECT],
    perform,
    sample: ARTICLE_SAMPLE,
    outputFields: ARTICLE_FIELDS,
  },
};

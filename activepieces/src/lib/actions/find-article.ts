import { createAction, Property } from '@activepieces/pieces-framework';

import { type Article, ARTICLE_FIELDS, describeArticle } from '../common/article';
import { birchseekAuth } from '../common/auth';
import { get } from '../common/client';
import { projectId } from '../common/props';

type ArticleAnswer = {
  article: Article & { status: string; meta_title: string | null; meta_description: string | null };
  body?: { html: string | null; markdown: string | null };
};

export const findArticle = createAction({
  auth: birchseekAuth,
  name: 'find_article',
  displayName: 'Find Article',
  description: 'Finds the newest article with a text in its title, keyword or slug, and gets its text.',
  aiMetadata: {
    description:
      'Finds the newest article of a BirchSeek project whose title, keyword or slug contains a text, and returns its HTML and Markdown. "found" is false when there is none. Read-only.',
    idempotent: true,
  },
  outputSchema: {
    fields: [
      { key: 'found', label: 'Found', format: 'boolean' },
      {
        key: 'article',
        label: 'Article',
        children: [
          ...ARTICLE_FIELDS,
          { key: 'status', label: 'Status' },
          { key: 'meta_title', label: 'SEO Title' },
          { key: 'meta_description', label: 'SEO Description' },
          { key: 'html', label: 'HTML', format: 'html' },
          { key: 'markdown', label: 'Markdown' },
        ],
      },
    ],
  },
  props: {
    project_id: projectId,
    text: Property.ShortText({ displayName: 'Title, Keyword or Slug', required: true }),
    status: Property.StaticDropdown({
      displayName: 'Status',
      description: 'Leave empty for all.',
      required: false,
      options: {
        options: [
          { label: 'Draft', value: 'draft' },
          { label: 'Scheduled', value: 'scheduled' },
          { label: 'Published', value: 'published' },
          { label: 'Failed', value: 'failed' },
          { label: 'Archived', value: 'archived' },
        ],
      },
    }),
  },
  async run({ auth, propsValue: { project_id: project, text, status } }) {
    const token = auth.secret_text;
    const query = { search: text, limit: '1', ...(status && { status }) };
    const { articles } = await get<{ articles: Article[] }>(token, `/projects/${project}/articles`, query);
    const [newest] = articles;
    if (!newest) return { found: false, article: null };
    const answer = await get<ArticleAnswer>(token, `/articles/${newest.id}`, { include_body: 'true' });
    const { article, body } = answer;
    return {
      found: true,
      article: {
        ...describeArticle(article),
        status: article.status,
        meta_title: article.meta_title,
        meta_description: article.meta_description,
        html: body?.html ?? null,
        markdown: body?.markdown ?? null,
      },
    };
  },
});

import type { OutputSchemaField } from '@activepieces/pieces-framework';

export type Article = {
  id: string;
  title: string | null;
  primary_keyword: string;
  slug: string | null;
  published_at: string | null;
  published_url: string | null;
};

/** The fields that an article has in a list and on its own. */
export function describeArticle(article: Article): Article {
  const { id, title, primary_keyword, slug, published_at, published_url } = article;
  return { id, title, primary_keyword, slug, published_at, published_url };
}

export const ARTICLE_SAMPLE: Article = {
  id: '0199f0c8-1111-7000-8000-000000000002',
  title: 'The best CRM for plumbers',
  primary_keyword: 'crm for plumbers',
  slug: 'best-crm-for-plumbers',
  published_at: '2026-12-01T09:00:00Z',
  published_url: 'https://acme.com/blog/best-crm-for-plumbers',
};

export const ARTICLE_FIELDS: OutputSchemaField[] = [
  { key: 'id', label: 'Article ID' },
  { key: 'title', label: 'Title' },
  { key: 'primary_keyword', label: 'Keyword' },
  { key: 'slug', label: 'Slug' },
  { key: 'published_at', label: 'Published At', format: 'datetime' },
  { key: 'published_url', label: 'Article URL', format: 'url' },
];

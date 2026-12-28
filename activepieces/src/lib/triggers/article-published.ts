import { DedupeStrategy, type Polling, pollingHelper } from '@activepieces/pieces-common';
import { type AppConnectionValueForAuthProperty, createTrigger, TriggerStrategy } from '@activepieces/pieces-framework';

import { type Article, ARTICLE_FIELDS, ARTICLE_SAMPLE, describeArticle } from '../common/article';
import { birchseekAuth } from '../common/auth';
import { get, getAll } from '../common/client';
import { projectId } from '../common/props';

type Auth = AppConnectionValueForAuthProperty<typeof birchseekAuth>;

const polling: Polling<Auth, { project_id: string }> = {
  strategy: DedupeStrategy.TIMEBASED,
  items: async ({ auth, propsValue, lastFetchEpochMS }) => {
    const path = `/projects/${propsValue.project_id}/articles`;
    const published = { status: 'published', date_field: 'published' };
    const token = auth.secret_text;
    // A test has no last fetch and needs only some articles.
    const articles = lastFetchEpochMS
      ? await getAll<'articles', Article>(token, path, 'articles', { ...published, from: day(lastFetchEpochMS) })
      : (await get<{ articles: Article[] }>(token, path, { ...published, limit: '5' })).articles;
    return articles
      .map((article) => ({
        epochMilliSeconds: Date.parse(article.published_at ?? '') || 0,
        data: describeArticle(article),
      }))
      .sort((a, b) => b.epochMilliSeconds - a.epochMilliSeconds);
  },
};

const day = (epochMs: number) => new Date(epochMs).toISOString().slice(0, 10);

export const articlePublished = createTrigger({
  auth: birchseekAuth,
  name: 'article_published',
  displayName: 'New Published Article',
  description: 'Triggers when an article is published on your site.',
  aiMetadata: { description: 'Starts a flow when BirchSeek publishes an article of the project on the site.' },
  outputSchema: { fields: ARTICLE_FIELDS },
  type: TriggerStrategy.POLLING,
  props: { project_id: projectId },
  sampleData: ARTICLE_SAMPLE,
  onEnable: async (context) => await pollingHelper.onEnable(polling, context),
  onDisable: async (context) => await pollingHelper.onDisable(polling, context),
  run: async (context) => await pollingHelper.poll(polling, context),
  test: async (context) => await pollingHelper.test(polling, context),
});

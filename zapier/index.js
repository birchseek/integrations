import { createRequire } from 'node:module';

import zapier from 'zapier-platform-core';

import authentication from './authentication.js';
import { authorize, refuse } from './client.js';
import addKeywords from './creates/add_keywords.js';
import approveGate from './creates/approve_gate.js';
import startArticle from './creates/start_article.js';
import findArticle from './searches/find_article.js';
import findProject from './searches/find_project.js';
import articlePublished from './triggers/article_published.js';
import { connectorList, keywordList, projectList, waitingRunList } from './triggers/dropdowns.js';
import runWaiting from './triggers/run_waiting.js';

const { version } = createRequire(import.meta.url)('./package.json');

const byKey = (...parts) => Object.fromEntries(parts.map((part) => [part.key, part]));

export default {
  version,
  platformVersion: zapier.version,
  flags: { cleanInputData: false },
  authentication,
  beforeRequest: [authorize],
  afterResponse: [refuse],
  triggers: byKey(
    articlePublished,
    runWaiting,
    projectList,
    connectorList,
    keywordList,
    waitingRunList,
  ),
  creates: byKey(startArticle, approveGate, addKeywords),
  searches: byKey(findArticle, findProject),
};

import { createCustomApiCallAction } from '@activepieces/pieces-common';
import { createPiece } from '@activepieces/pieces-framework';
import { PieceCategory } from '@activepieces/shared';

import { addKeywords } from './lib/actions/add-keywords';
import { approveGate } from './lib/actions/approve-gate';
import { findArticle } from './lib/actions/find-article';
import { findProject } from './lib/actions/find-project';
import { startArticle } from './lib/actions/start-article';
import { birchseekAuth } from './lib/common/auth';
import { API_URL } from './lib/common/client';
import { articlePublished } from './lib/triggers/article-published';
import { runWaiting } from './lib/triggers/run-waiting';

export const birchseek = createPiece({
  displayName: 'BirchSeek',
  description: 'Writes SEO articles, checks each claim against its source and publishes after your approval.',
  minimumSupportedRelease: '0.82.0',
  logoUrl: 'https://birchseek.com/icon-512.png',
  authors: ['zhom'],
  categories: [PieceCategory.MARKETING, PieceCategory.CONTENT_AND_FILES],
  auth: birchseekAuth,
  actions: [
    startArticle,
    approveGate,
    addKeywords,
    findArticle,
    findProject,
    createCustomApiCallAction({
      auth: birchseekAuth,
      baseUrl: () => API_URL,
      authMapping: async (auth) => ({ Authorization: `Bearer ${auth.secret_text.trim()}` }),
    }),
  ],
  triggers: [articlePublished, runWaiting],
});

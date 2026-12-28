import { PieceAuth } from '@activepieces/pieces-framework';

import { get } from './client';

export const birchseekAuth = PieceAuth.SecretText({
  displayName: 'API Token',
  description: `1. In BirchSeek, open [Settings > Account > API tokens](https://birchseek.com/app/settings/) and make a token.
2. Select the scopes \`projects:read\`, \`pipeline:read\`, \`pipeline:write\` and \`approve\`. Add \`publish\` only if a flow must publish articles.
3. Copy the token. It starts with \`bsk_mcp_\`.

You need a paid BirchSeek plan to start articles.`,
  required: true,
  validate: async ({ auth }) => {
    try {
      await get(auth, '/me');
      return { valid: true };
    } catch (error) {
      return { valid: false, error: error instanceof Error ? error.message : 'BirchSeek did not answer.' };
    }
  },
});

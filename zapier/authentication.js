import { get } from './client.js';

export default {
  type: 'custom',
  fields: [
    {
      key: 'api_token',
      label: 'API token',
      type: 'password',
      required: true,
      helpText:
        'In BirchSeek, open [Settings > Account > API tokens](https://birchseek.com/app/settings/) and make a token. Select the scopes `projects:read`, `projects:write`, `pipeline:read`, `pipeline:write` and `approve`. Add `publish` only if a Zap must publish articles. You need a paid BirchSeek plan to start articles.',
    },
  ],
  test: async (z) => (await get(z, '/me')).user,
  connectionLabel: '{{email}}',
};

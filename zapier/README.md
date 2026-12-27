# BirchSeek for Zapier

A [Zapier Platform](https://docs.zapier.com/platform) app for the
[BirchSeek REST API](https://birchseek.com/docs/api/). You need a paid BirchSeek plan to start articles.

| Part | Name | Token scope |
| --- | --- | --- |
| Trigger | New Published Article | `projects:read`, `pipeline:read` |
| Trigger | New Approval Request | `pipeline:read`, `projects:read` |
| Action | Start Article | `projects:read`, `pipeline:write` |
| Action | Approve Article Step | `projects:read`, `pipeline:read`, `approve`, and `publish` to publish |
| Action | Add Keywords | `projects:read`, `pipeline:write` |
| Search | Find Article | `projects:read`, `pipeline:read` |
| Search | Find Project | `projects:read` |

The triggers poll. Zapier accepts no webhook in a public integration that a person must set up by
hand, and the BirchSeek API has no route to subscribe one.

## Develop

```sh
npm install
npm test
npx zapier-platform validate
```

`node test/live.js FOLDER` runs each part against a BirchSeek test server. The file says how.

MIT license.

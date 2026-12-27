# Zapier App Directory

Checked on 2026-12-27 on
https://docs.zapier.com/integrations/publish/integration-publishing-requirements and
https://docs.zapier.com/integrations/publish/public-integration. Zapier takes public integrations from
the company that owns the API, at no charge. It replies in 1 week or less. The integration is then in
beta for 90 days.

## Form fields

| Field | Text |
| --- | --- |
| Name | BirchSeek |
| Description (140 characters at most) | BirchSeek is a content tool that writes SEO articles, checks each claim against its source, and publishes them after your approval. |
| Homepage URL | https://birchseek.com |
| Category | Artificial Intelligence > AI Content Generation |
| Logo | `store/logo-512.png` (512 x 512, transparent) |
| Primary color | `#2C6E49` |
| Intended audience | Public |
| Role | Employee of the company that owns the API |
| API documentation | https://birchseek.com/docs/api/ |
| OpenAPI document | https://api.birchseek.com/v1/api/openapi.json |
| Support email | contact@birchseek.com |
| Terms | https://birchseek.com/terms-of-service/ |
| Privacy | https://birchseek.com/privacy-policy/ |

Notes for the reviewer:

> BirchSeek needs a paid plan. The test account has one. To connect, make an API token in BirchSeek
> under Settings > Account > API tokens and select all scopes.
>
> Start Article costs credits and starts a run that takes some time. The run then waits at four gates:
> topic, brief, draft and publish. New Approval Request triggers at each gate, and Approve Article Step
> approves it. BirchSeek refuses the approval of a draft that fails its quality checks, and the error
> names each check. That is the intended behavior.
>
> Both triggers poll, because the API has no route to subscribe a webhook.

## Steps

1. Sign in at https://developer.zapier.com with an address at birchseek.com. Zapier wants an admin of
   the integration with an address on the domain of the app.
2. In `zapier/`: `npm install`, `npx zapier-platform login`, `npx zapier-platform register "BirchSeek"`,
   `npx zapier-platform push`. The push builds the package (`build/build.zip`).
3. Upload the logo and enter the fields above.
4. Make one Zap for each trigger, action and search with a real account. Turn each Zap on, and let it
   run with success one time. Do not delete the Zaps or their history. Start Article costs 28 credits,
   and the approval of Publish needs a draft that passes its checks.
5. Make a BirchSeek account for `integration-testing@zapier.com`: a plan that does not expire, one
   project with a connector that passed its test, some keywords and one published article. Zapier must
   be able to change its password.
6. Select **Publish**, complete the form and submit it.

## Tests

- `npm test`: 10 tests.
- `npx zapier-platform validate`: the schema is correct, and 28 of 28 integration checks pass.
- `node test/live.js`: each part except the approval with success ran against a real BirchSeek API on a
  test server.
- On 2026-12-27, three Zaps ran live on zapier.com and used each trigger, action and search. The article
  went to a test webhook.

## State

The integration is app 254325, version 1.0.0. The form is filled in, and 46 of 47 checks pass. Zapier
does not open **Submit for review** until 3 users each have a live Zap with a successful run
([S001](https://docs.zapier.com/integrations/publish/integration-checks-reference#s001-3-users-with-a-live-zap)).
They must be real users: Zapier removes integrations with false ones.

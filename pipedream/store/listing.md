# Pipedream registry

Checked on 2026-12-27 on https://pipedream.com/docs/components/contributing and in the repository.
Pipedream takes components from the community. It reviews the pull request of a new app only after its
team has added the app, so the issue goes first.

## 1. App request

A new issue with the template
[App / Integration Request](https://github.com/PipedreamHQ/pipedream/issues/new?template=app---service-integration.md):

Title: `[APP] BirchSeek`

> **Name of app / service**
>
> BirchSeek (https://birchseek.com). It writes SEO articles and checks each claim against its source. It
> needs a paid plan.
>
> **Link to developer documentation**
>
> https://birchseek.com/docs/api/ and the OpenAPI document https://api.birchseek.com/v1/api/openapi.json
>
> Authentication: an API token in the header `Authorization: Bearer <token>`. The user makes it under
> Settings > Account > API tokens. Test request: `GET https://api.birchseek.com/v1/api/me`.
>
> **Is lack of support preventing you from moving forward, or do you have a workaround?**
>
> HTTP requests work today.
>
> **Are there specific actions or triggers you'd like to see for this app?**
>
> The components are ready, with 14 actions and 2 sources. I will open the pull request when the app
> exists. They use the slug `birchseek` and the auth field `api_token`.

Logo, if the team asks for it: `store/logo-512.png` (512 x 512, transparent).

## 2. Pull request

After the team adds the app:

1. Check the slug and the name of the auth field that the team chose. When the field is not `api_token`,
   change `this.$auth.api_token` in `birchseek.app.mjs`.
2. Fork the repository and copy `pipedream/birchseek` to `components/birchseek`. When the team made that
   folder, keep its `package.json` fields and set the version to `0.1.0`.
3. Run `pnpm install`, then `pnpm exec eslint components/birchseek`. The install changes
   `pnpm-lock.yaml`: commit it too.
4. Open the pull request to `master`, and complete the checklist of the template.

Title: `New Components - birchseek`

> Adds the BirchSeek app with 14 actions and 2 polling sources for its REST API: start an article,
> approve or reject its steps, add keywords, and read articles, claims and runs. BirchSeek needs a paid
> plan, so write to contact@birchseek.com for a test token.

CodeRabbit reviews the pull request first. Answer each comment, and do not mark one as resolved.

## Tests

- The repository's own ESLint config, `findBadKeys.js` and `checkComponentAppProp.js` pass.
- `test/live.mjs`: each action and source ran against a real BirchSeek API on a test server.
- Not tested: Pipedream itself, because it needs an account and the app in its registry.

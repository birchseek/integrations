# n8n Creator Portal

Rules checked on 2026-12-27: one service for each package, no run-time dependencies, MIT license,
published by GitHub Actions with npm provenance, English texts, and a clean run of
`@n8n/scan-community-package`.

| Field | Text |
| --- | --- |
| Package | `n8n-nodes-birchseek` |
| Description | n8n trigger node that starts a workflow when BirchSeek publishes an article |
| Repository | https://github.com/birchseek/integrations/tree/main/n8n |
| Category | Marketing & Content |
| Official representative | Yes. The company that runs birchseek.com publishes this node |
| Contact | contact@birchseek.com |
| Icon | `icons/birchseek.svg` |
| Screenshot | `store/workflow.png` (1440 x 900) |

Note for the reviewer:

> The trigger receives a signed webhook. It checks an HMAC-SHA256 signature over the raw body, and it
> makes no requests. You can test it with no BirchSeek account: make a credential with the secret
> `whsec_n8n_test_0123456789abcdef`, activate the workflow, clone the repository and run
> `node tools/deliver.mjs --url PRODUCTION_URL --secret whsec_n8n_test_0123456789abcdef --event article`.

## Steps

1. npm lets a workflow publish only a package that exists. For the first version, make a granular
   token (**Read and write**, all packages of the account, bypass of two-factor authentication on) and
   save it as the secret `NPM_TOKEN` of the repository `birchseek/integrations`.
2. Run the workflow **Publish n8n node** (`.github/workflows/publish-n8n.yml`), by hand or with the tag
   `n8n-v0.1.0`.
3. On npmjs.com, open the package, **Settings > Trusted publisher > GitHub Actions**: organization
   `birchseek`, repository `integrations`, workflow `publish-n8n.yml`, no environment. Then delete the
   secret and the token.
4. Run `npx @n8n/scan-community-package n8n-nodes-birchseek`. It now checks the provenance too.
5. Sign in at https://creators.n8n.io/nodes and submit the package. Check the box for official
   representatives.

For a later version: change `version` in `n8n/package.json`, commit, and push the tag `n8n-vX.Y.Z`.

## Tests

`npm test` runs the unit tests. `sh test/run.sh 2.50.20 5701` runs the node in a real n8n and sends the
delivery suite. One suite check cannot pass: n8n itself answers `422`, and not `400`, to a body that is
not JSON.

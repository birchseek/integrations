# n8n Creator Portal

Rules checked on 2026-12-27: one service for each package, no run-time dependencies, MIT license,
published by GitHub Actions with npm provenance, English texts, and a clean run of
`@n8n/scan-community-package`.

| Field | Text |
| --- | --- |
| Package | `n8n-nodes-birchseek` |
| Version | 0.2.0 |
| Description | n8n nodes for BirchSeek: start SEO articles, approve them, and start a workflow when one is published |
| Price note | You need a paid BirchSeek plan. The nodes cost nothing extra |
| Repository | https://github.com/birchseek/integrations/tree/main/n8n |
| Category | Marketing & Content |
| Official representative | Yes. The company that runs birchseek.com publishes this node |
| Contact | contact@birchseek.com |
| Icon | `icons/birchseek.svg` |
| Screenshots | `store/action.png`, `store/workflow.png` (1440 x 900) |

Note for the reviewer:

> The package has an action node and a trigger node for one service. The action node uses the public
> REST API (https://birchseek.com/docs/api/) and needs a BirchSeek account with a paid plan. We give you
> a token for the review when you write to contact@birchseek.com.
>
> The trigger receives a signed webhook. It checks an HMAC-SHA256 signature over the raw body, and it
> makes no requests. You can test the trigger with no BirchSeek account: make a credential with the secret
> `whsec_n8n_test_0123456789abcdef`, activate the workflow, clone the repository and run
> `node tools/deliver.mjs --url PRODUCTION_URL --secret whsec_n8n_test_0123456789abcdef --event article`.

## Steps

1. On npmjs.com, open the package `n8n-nodes-birchseek`, **Settings > Trusted publisher > GitHub
   Actions**: organization `birchseek`, repository `integrations`, workflow `publish-n8n.yml`, no
   environment. No npm token is necessary, and the repository needs no secret.
2. Push the tag `n8n-v0.2.0`, or run the workflow **Publish n8n node** by hand.
3. Run `npx @n8n/scan-community-package n8n-nodes-birchseek`. It now checks the provenance too.
4. Sign in at https://creators.n8n.io/nodes and submit the package. Check the box for official
   representatives.

For a later version: change `version` in `n8n/package.json`, commit, and push the tag `n8n-vX.Y.Z`.

## Tests

`npm test` runs the unit tests. `sh test/run.sh 2.50.20 5701` runs the node in a real n8n and sends the
delivery suite. With the three
variables that `test/api.mjs` names, it also runs each operation of the action node against a BirchSeek
test server. One suite check cannot pass: n8n itself answers `422`, and not `400`, to a body that is
not JSON.

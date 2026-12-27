# Dify Marketplace

The Marketplace takes a pull request to https://github.com/langgenius/dify-plugins. Rules checked on
2026-12-28: `docs/plugin-submission-requirements.md` and `docs/marketplace-curation-policy.md` there, and
https://docs.dify.ai/en/develop-plugin/publishing/standards/contributor-covenant-code-of-conduct. The
plugin must be free to install, and this one is. BirchSeek itself needs a paid plan, and the README and
the pull request say so.

The Marketplace reads all texts from the package:

| Field | Source | Text |
| --- | --- | --- |
| Author and name | `manifest.yaml` | `birchseek/birchseek` |
| Label | `manifest.yaml` | BirchSeek |
| Description | `manifest.yaml` | Start SEO articles in BirchSeek, approve each step and read the results. Each claim in an article cites a source that was checked. |
| Tags | `manifest.yaml` | business, agent |
| Icon | `_assets/icon.svg` | the brand icon |
| Page | `README.md` | |
| Privacy | `PRIVACY.md` | |
| Repository, contact | `manifest.yaml` | https://github.com/birchseek/integrations/tree/main/dify, contact@birchseek.com |

## Build

`mkdir -p dify/build && dify plugin package ./dify -o dify/build/birchseek-0.1.0.difypkg`, from the root of
this repository, with the `dify` CLI of https://github.com/langgenius/dify-plugin-daemon/releases.

Package: `dify/build/birchseek-0.1.0.difypkg`.

## Steps

1. Fork https://github.com/langgenius/dify-plugins with the GitHub account that owns the submission.
2. Add one file: `birchseek/birchseek/birchseek-0.1.0.difypkg`. The README there also mentions the source
   code next to it, but the check accepts one `.difypkg` for each pull request, and the source repository is
   in the manifest.
3. Open a pull request to `main` with the title `feat: add BirchSeek plugin 0.1.0` and the text of
   `pull-request.md`. The template must stay complete, because a check reads it.
4. Reviewers can ask for a token to test with the real API. Make one with the scopes `projects:read`,
   `pipeline:read`, `pipeline:write` and `approve`, and send it by mail, never in the pull request.
5. After the merge, the plugin is in the Marketplace on its own.

A new version needs a higher `version` in `manifest.yaml` and a pull request with only the new package, in
place of the old one.

## Tests

`tests/test_tools.py` runs each tool against a stand-in for the API. `tests/run_package.py` runs the package
with `dify plugin run`. `tests/dify.sh` installs it in Dify Community Edition and runs a workflow.
Passed with Dify 1.15.0 and 1.21.1. Not tested on Dify Cloud.

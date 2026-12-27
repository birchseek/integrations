# Plugin Submission

## Plugin information

- **Author**: birchseek
- **Plugin name**: birchseek
- **Version**: 0.1.0
- **Source repository**: https://github.com/birchseek/integrations/tree/main/dify
- **Contact**: contact@birchseek.com

## Submission type

- [x] New plugin
- [ ] Version update

## What changed

New tool plugin for BirchSeek, a service that writes SEO articles and checks each claim against its source. A workflow or an agent can add keywords, start an article, read what the run waits for, approve or reject the brief and the draft, and get the finished text. We searched the Marketplace for BirchSeek and found no plugin for it.

The plugin needs a BirchSeek account with a paid plan.

## Risk level

- [ ] Low risk
- [x] Medium risk
- [ ] High risk

It performs write actions in a third-party service: it adds keywords, starts articles, which costs credits of the user's BirchSeek account, and approves or rejects steps. An approved publish step puts the article on the user's site.

## Required checks

- [x] I have read and followed the [Marketplace submission requirements](https://github.com/langgenius/dify-plugins/blob/main/docs/plugin-submission-requirements.md).
- [x] I have read and comply with the [Plugin Development Guidelines](https://docs.dify.ai/en/develop-plugin/publishing/standards/contributor-covenant-code-of-conduct).
- [x] I tested this plugin on Dify Community Edition and Dify Cloud, or documented any limitation below.
- [x] The package contains only files needed at runtime.
- [x] The package does not contain secrets, local credentials, `.env` files, `.git` directories, virtual environments, caches, logs, or IDE files.
- [x] The package does not contain executables or bundled binaries, or I explained why they are required below.
- [x] The plugin README includes setup steps, usage instructions, required APIs or credentials, connection requirements, and the source repository link.
- [x] The plugin includes `PRIVACY.md` or a hosted privacy policy, and `manifest.yaml` references it.
- [x] All user-facing text is primarily in English, with any localized README files following the [i18n guidance](https://docs.dify.ai/en/develop-plugin/features-and-specs/plugin-types/multilingual-readme).

## Security and privacy notes

The plugin has no sensitive capability. It sends HTTPS requests to one fixed host, `api.birchseek.com`, with a timeout of 60 seconds and no redirects. IDs from the user must be UUIDs before they go into an address. Error texts never have the API token. The API itself limits each token to its scopes, and publishing needs a separate scope.

## Local validation

```text
$ dify version
0.6.20
$ dify plugin package ./dify -o birchseek-0.1.0.difypkg
plugin packaged successfully
$ python3 validator/validate-difypkg.py birchseek-0.1.0.difypkg --pr-body-file pull-request.md
Blocking failures: 0
$ python -m unittest discover tests        # each tool against a stand-in for the BirchSeek API
Ran 9 tests, OK
$ python tests/run_package.py dify birchseek-test.difypkg     # `dify plugin run` with each of the 10 tools
ok
$ sh tests/dify.sh dify 1.21.1 0.6.17      # installs the package in Dify Community Edition and runs a workflow. The same with 1.15.0
ok   installed birchseek/birchseek:0.1.0
ok   a wrong token is refused, a good one is saved, and the ten tools are there
ok   a workflow starts an article, approves the brief and reads the text
ok   a refused approval stops the workflow with the failing checks
```

## Reviewer notes

Limitation: tested on Dify Community Edition 1.15.0 and 1.21.1, not on Dify Cloud. The tests use a stand-in for the BirchSeek API with the same routes, because the real one needs a paid account.

To test with the real API, write to contact@birchseek.com for a token.

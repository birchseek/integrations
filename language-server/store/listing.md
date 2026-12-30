# Lists for the language server

| List | Rule | State |
| --- | --- | --- |
| nvim-lspconfig | 100 stars on GitHub, or proof that people use the server (CONTRIBUTING.md, "Criteria") | too early |
| mason-registry | 100 stars, 5,000 VS Code downloads, or a config in nvim-lspconfig (CONTRIBUTING.md, "Requirements") | too early |
| Zed extensions | an extension in its own repository, https://github.com/birchseek/zed-seo-check | see there |
| JetBrains Marketplace | a company is a trader and must give a public address, a phone number and bank details | not possible |

## nvim-lspconfig

File `lsp/birchseek_ls.lua` with the configuration of `README.md`, without `settings`. A command must
start with `:Lsp`, so `SeoCheck` becomes `LspBirchseekCheckFile`.

## mason-registry

File `packages/birchseek-language-server/package.yaml`:

```yaml
---
name: birchseek-language-server
description: Checks Markdown and MDX posts for SEO problems while you write, with quick fixes.
homepage: https://github.com/birchseek/integrations/tree/main/language-server
licenses:
  - MIT
languages:
  - Markdown
  - MDX
categories:
  - LSP
  - Linter

source:
  id: pkg:npm/%40birchseek/language-server@0.1.0

bin:
  birchseek-language-server: npm:birchseek-language-server
```

## Tests

- `npm test -w language-server` talks to the server as an editor does.
- `sh language-server/test/neovim/run.sh VERSION` runs the configuration of `README.md` in Neovim on
  Linux (0.11.0 and 0.13.0 pass).
- Helix 25.07.1 was tested by hand with the configuration of `README.md`.

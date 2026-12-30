# @birchseek/language-server

A language server that checks Markdown and MDX posts for SEO problems while you write, with quick
fixes. It has the checks of the
[VS Code extension](https://marketplace.visualstudio.com/items?itemName=birchseek.seo-check) for Zed,
Neovim, Helix and each other editor with the Language Server Protocol. It needs Node 20 or later and
no account, and makes no network requests.

```sh
npm install --global @birchseek/language-server
```

An editor starts it with `birchseek-language-server --stdio`.

## Zed

The [Zed extension](https://github.com/birchseek/zed-seo-check) installs and starts the server.

## Neovim

Neovim 0.11 or later, in `init.lua`:

```lua
vim.filetype.add({ extension = { mdx = "mdx" } })
vim.lsp.config("birchseek_ls", {
  cmd = { "birchseek-language-server", "--stdio" },
  filetypes = { "markdown", "mdx" },
  root_markers = { "package.json", ".git" },
  settings = { birchseekSeo = { titleSuffix = " | Acme" } },
  on_attach = function(client, buffer)
    vim.api.nvim_buf_create_user_command(buffer, "SeoCheck", function()
      client:exec_cmd({ command = "birchseekSeo.checkFile", arguments = { vim.uri_from_bufnr(buffer) } })
    end, { desc = "Check a file that the settings leave out" })
  end,
})
vim.lsp.enable("birchseek_ls")
```

`gra` shows the quick fixes at the cursor, and `:SeoCheck` checks a file that is not in a posts folder.

## Helix

In `languages.toml`:

```toml
[language-server.birchseek]
command = "birchseek-language-server"
args = ["--stdio"]
config = { birchseekSeo = { titleSuffix = " | Acme" } }

[[language]]
name = "markdown"
language-servers = ["birchseek"]
```

`language-servers` replaces the default list, so add the other servers that you use.

## Which files it checks

By default it checks `.md` and `.mdx` files in folders named `content`, `blog`, `posts`, `_posts`,
`_drafts`, `articles` and `news`. It leaves out README, CHANGELOG, CONTRIBUTING, LICENSE and similar
files. The command `birchseekSeo.checkFile`, with the URI of an open file as its argument, checks any
other Markdown file.

## Rules

| Rule | Severity | Finds |
| --- | --- | --- |
| `title-missing` | error | no title in the front matter or the text |
| `title-width` | warning | a title wider than 600 px in the font of Google's results |
| `description-missing` | error | no meta description |
| `description-width` | warning | a description wider than 990 px |
| `description-short` | notice | a description narrower than 330 px |
| `h1-missing` | error | no main heading |
| `h1-multiple` | error | more than one main heading. Quick fix: make it an h2 |
| `heading-empty` | warning | a heading with no text. Quick fix: remove it |
| `heading-order` | warning | a level that is left out. Quick fix: use the next level |
| `image-alt` | error | an image with no alt text. Write `<img alt="">` for decoration |
| `link-broken` | error | a relative link or image to a file that does not exist, or a `#heading` that is not in the post. Quick fix: the one file or heading that differs only in letter case or in `.md` and `.mdx` |
| `figure-source` | warning | a sentence with a figure, in a paragraph with no link to another site and no footnote |

Google publishes no pixel limits, so 600 and 990 are working figures. `figure-source` does not check
that a figure is correct. Links such as `/blog/` and `../next-post/` are addresses of the built site
and are not checked.

## Settings

The server asks the editor for the section `birchseekSeo`. It also reads the same names from
`initializationOptions`.

| Setting | What it does |
| --- | --- |
| `include` | Files to check, as globs on the full path: `["**/src/pages/guides/**"]` |
| `exclude` | Files to leave out, also when `include` names them |
| `titleFields` | Front matter fields with the title, best first. `seo.title` goes into an object |
| `descriptionFields` | Front matter fields with the description, best first |
| `titleSuffix` | Text that your site adds to each title, for example ` \| Acme`. It counts toward the width |
| `titleIsHeading` | `true` when your site shows the front matter title as the h1, `false` when it does not |
| `site` | The address of your site. A link to it does not count as a source |
| `rules` | A severity for a rule, or `off`: `{ "figure-source": "off" }` |

Made by [BirchSeek](https://birchseek.com). Questions: contact@birchseek.com. MIT license.

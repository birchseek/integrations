# Store listing: BirchSeek SEO Check for VS Code 1.0.0

Build: `npm ci && npm run checks && npm run package`
Package: `build/seo-check-1.0.0.vsix`

Both stores read every field from the package. The page text is `README.md`.

- Identifier: `birchseek.seo-check`
- Name: BirchSeek SEO Check
- Description: Check Markdown and MDX posts for SEO problems while you write: title and description width, headings, alt texts, broken links and figures with no source.
- Categories: Linters, Other
- Tags: seo, markdown, mdx, frontmatter, blog, meta description, title tag, broken links, alt text, linter
- License: MIT
- Homepage: https://birchseek.com
- Support: https://github.com/birchseek/integrations/issues and contact@birchseek.com
- Icon: `icon.png`, 256 px. Banner colour: #2c6e49
- Images: `images/screenshot-1-problems.png` is in the README. `images/screenshot-2-quick-fix.png` is a second one for other listings.
- Privacy: the extension collects nothing and makes no network requests.

## Visual Studio Marketplace

1. Go to https://marketplace.visualstudio.com/manage and create the publisher: ID `birchseek`, name BirchSeek, website https://birchseek.com, support contact@birchseek.com, logo `icon.png`.
2. New extension, Visual Studio Code, upload the `.vsix`. This needs no access token.
3. Wait for the verification mail or the "Verified" state in the list.
4. The check mark for a verified publisher needs a DNS TXT record on birchseek.com, and the Marketplace gives it only to a publisher that had an extension there for six months.

New versions: raise the version in `package.json` and push. `.github/workflows/publish-vscode.yml` publishes it
with trusted publishing (policy "SEO Check" of the publisher `birchseek`), so there is no token.

## Open VSX

1. Make an account at eclipse.org with the GitHub user name of the account that signs in to open-vsx.org.
2. Sign in at https://open-vsx.org, open Settings, log in with Eclipse and sign the Publisher Agreement.
3. Create an access token. Then run `npx ovsx create-namespace birchseek -p <token>` and `npx ovsx publish build/seo-check-1.0.0.vsix -p <token>`.
4. To own the namespace, open an issue at https://github.com/EclipseFdn/open-vsx.org/issues. Without it, the page shows a warning that the publisher is not verified.

Publish in the Marketplace first. Open VSX compares the identifier with the Marketplace and can hold the extension for a review when the namespace has no owner.

## Test instructions

> Open a folder that has `content/blog/post.md`. Put `#### A heading` under `# A title` in the post. The heading gets a warning with the quick fix "Make it an h2", and the status bar shows the number of problems.

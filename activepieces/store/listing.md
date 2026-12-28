# Activepieces

Checked on 2026-12-28 in https://github.com/activepieces/activepieces: `CONTRIBUTING.md` and
`docs/build-pieces/sharing-pieces/`.

Activepieces has paused pull requests from people outside its team. A bot closes them. Its rules tell makers to
publish a piece as an npm package of their own, and a platform admin installs it by name.

## npm

`npm publish --access public` in this folder. It builds the package first. The name is
`@birchseek/piece-birchseek`.

## Pull request, when Activepieces takes them again

1. Copy `src/` to `packages/pieces/community/birchseek/src/` in a fork, with `package.json`, `tsconfig.json`,
   `tsconfig.lib.json` and `.eslintrc.json` of a new piece there (`npm run create-piece`).
2. Import `PieceCategory` from `@activepieces/pieces-framework`. The rules there refuse
   `@activepieces/shared`.
3. Add `classification` to each action: `READ` for Find Project, `SEARCH` for Find Article, `WRITE` for the others.
4. Send `store/logo-512.png` with the pull request. Pieces there use
   `https://cdn.activepieces.com/pieces/birchseek.png` as `logoUrl`.
5. Make the translation file: `npm run cli pieces generate-translation-file birchseek`.
6. Title: `feat(birchseek): add new piece with actions and triggers`. Text:

> This adds a piece for BirchSeek, an SEO article writer that checks each claim against its source. It has two
> polling triggers (new published article, new approval request) and five actions to start an article, approve a
> step, add keywords, and find an article or a project.
>
> I'm the developer of BirchSeek. The app needs a paid plan, so I can give you a test account.

## Tests

- `npm test`: 14 tests of the built package.
- `test/run.sh 0.95.0`: installation, connection, dropdown, and two live flows with each trigger and action.

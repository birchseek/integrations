# DatoCMS marketplace

There is no form. DatoCMS lists each npm package that follows these rules within one hour:
https://www.datocms.com/docs/plugin-sdk/publishing-to-marketplace

- the name starts with `datocms-plugin-`, and the keywords have `datocms-plugin`
- `datoCmsPlugin` has `title`, `entryPoint` and `permissions`
- `coverImage` and `previewImage` are files in the package: PNG, WebP, GIF or JPEG, and no SVG

The page of the plugin shows `README.md` and links to `homepage`.

## Tests

`npm test` runs the unit tests. To try a build in a real project, add a private plugin with the address of the
`dist` folder.

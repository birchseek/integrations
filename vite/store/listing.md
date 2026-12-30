# Vite Plugin Registry

List: https://registry.vite.dev/plugins. A daily job reads npm and adds each package with the keyword
`vite-plugin`, with no review. It takes the supported versions from `peerDependencies` and
`compatiblePackages`, and the links from `homepage` and `repository`. The registry replaces the plugin
list of awesome-vite.

VitePress has no plugin list. The packages page of svelte.dev takes packages with Svelte code.

## Steps

1. Publish `@birchseek/checks` 0.1.7 first.
2. `cd vite && npm publish`. The `prepack` script builds it.

## Tests

`npm run test:tools -w vite` builds three sites and compares the report and `llms.txt`:

- plain Vite 5.0.0, 6.0.0, 7.0.0 and 8, each also with the app builder (`builder: {}`)
- VitePress 1.0.0, the newest 1 and the 2.0 alpha, each also with `cleanUrls`
- SvelteKit 2.0.0, the newest 2 and 3, with `@sveltejs/adapter-static`

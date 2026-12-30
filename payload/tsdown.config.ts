import { defineConfig } from "tsdown";

export default defineConfig([
  { entry: ["src/index.ts"], platform: "node", dts: true, fixedExtension: false },
  {
    entry: ["src/client.ts"],
    platform: "browser",
    dts: true,
    clean: false,
    banner: { js: '"use client";' },
  },
]);

import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/receiver.ts"],
  platform: "neutral",
  dts: true,
  fixedExtension: false,
});

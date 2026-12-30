import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// DatoCMS serves the package from a folder, so the addresses are relative.
export default defineConfig({ base: "./", plugins: [react()] });

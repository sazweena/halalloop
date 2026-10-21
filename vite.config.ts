import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base matches the GitHub Pages path: https://sazweena.github.io/halalloop/
export default defineConfig({
  base: "./",
  plugins: [react()],
});

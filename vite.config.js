import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Relative paths: the marketing page also works as a static site.
  base: "./",
  plugins: [react(), tailwindcss()],
  server: {
    // The Express API runs on 4000. The browser calls /api on the Vite host.
    proxy: {
      "/api": "http://localhost:4000",
    },
  },
});

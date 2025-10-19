import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/session": "http://localhost:8000",
      "/tool-call": "http://localhost:8000",
      "/tasks": "http://localhost:8000",
      "/notes": "http://localhost:8000",
      "/pulse": "http://localhost:8000",
      "/static": "http://localhost:8000",
    },
  },
});

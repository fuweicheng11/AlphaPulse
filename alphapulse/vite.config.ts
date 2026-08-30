import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  define: {
    __BASE_PATH__: JSON.stringify("/"),
  },
  // 排除 preview 静态快照目录，避免被 vite 当作入口扫描
  optimizeDeps: {
    entries: ["index.html", "src/**/*.{ts,tsx}"],
  },
  server: {
    port: 5173,
    fs: {
      // 禁止访问 preview 目录里的旧快照
      deny: ["preview/**"],
    },
    watch: {
      ignored: ["**/preview/**"],
    },
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
});

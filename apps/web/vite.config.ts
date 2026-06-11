import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const SERVER_TARGET = "http://localhost:3030";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: SERVER_TARGET, changeOrigin: true },
      "/socket.io": { target: SERVER_TARGET, ws: true, changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});

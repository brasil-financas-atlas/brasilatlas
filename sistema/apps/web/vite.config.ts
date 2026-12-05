import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  build: { outDir: "dist", sourcemap: true },
  server: {
    port: 5173,
    // No ambiente local, o servidor (apps/api) responde no mesmo endereço do aplicativo,
    // para o cookie de sessão valer: /api (login) e /v1 (dados).
    proxy: {
      "/api": "http://localhost:3000",
      "/v1": "http://localhost:3000",
    },
  },
});

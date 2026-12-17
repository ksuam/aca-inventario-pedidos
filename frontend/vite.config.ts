import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En desarrollo, /api se reenvía a la API local: el navegador ve un solo origen,
// igual que en AWS (CloudFront sirve la SPA y /api/* desde el mismo dominio).
// API_PROXY_TARGET permite apuntar a otra API (lo usan las pruebas de Playwright).
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: { '/api': apiTarget },
  },
  preview: {
    port: 4173,
    proxy: { '/api': apiTarget },
  },
});

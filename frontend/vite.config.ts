import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Конфіг виконується в Node; тип process оголошуємо тут, щоб не тягнути @types/node у фронтенд.
declare const process: { env: Record<string, string | undefined> };

// У режимі розробки запити /api проксіюються на бекенд (порт 4000).
// VITE_BASE — шлях сайту при збірці для GitHub Pages (напр. /CourseWork2026/).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1000 },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
});

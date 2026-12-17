import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// У режимі розробки запити /api проксіюються на бекенд (порт 4000).
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1000 },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000' },
  },
});

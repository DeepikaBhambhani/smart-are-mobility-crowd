import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const proxy = { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false } };

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0', proxy },
  preview: { proxy },
});

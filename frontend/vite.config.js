import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server runs on 5173. Requests to the backend go through VITE_API_URL
// (see .env), so no proxy is strictly required, but we add one for /api and the
// short-link redirect convenience during development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
});

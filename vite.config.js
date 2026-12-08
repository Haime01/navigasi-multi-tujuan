import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Konfigurasi Vite: cukup mengaktifkan plugin React (JSX + Fast Refresh).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true, // otomatis membuka browser saat `npm run dev`
  },
  build: {
    // maplibre-gl berukuran besar (~800 KB); naikkan batas peringatan agar log build bersih
    chunkSizeWarningLimit: 1500,
  },
});

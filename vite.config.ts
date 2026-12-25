import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './', // läuft unter jedem Pfad, auch github.io/<repository>/
  build: {
    chunkSizeWarningLimit: 3000, // PDF-Bibliothek, wird nur bei Bedarf geladen
    rollupOptions: {
      input: { portal: 'index.html', kalender: 'kalender.html' }
    }
  }
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // A list of every built file. The service worker (public/sw.js) caches all of them on
    // install, so pages you haven't opened yet still work offline.
    manifest: 'asset-manifest.json',
  },
})

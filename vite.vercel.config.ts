import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A plain static build for Vercel. The Cloudflare Worker and its D1 binding
// are intentionally absent; the preview uses a browser-local demo API.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist-vercel',
    emptyOutDir: true,
  },
})
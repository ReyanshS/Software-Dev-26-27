import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A plain static build for Vercel. The Cloudflare Worker and its D1 binding
// are intentionally absent; the preview uses a browser-local demo API.
export default defineConfig({
  plugins: [react()],
  // This build is the static, browser-local preview. Set the flag here so a
  // Vercel dashboard environment variable can never switch it into API mode.
  define: {
    'import.meta.env.VITE_DEMO': JSON.stringify('true'),
  },
  build: {
    outDir: 'dist-vercel',
    emptyOutDir: true,
  },
})
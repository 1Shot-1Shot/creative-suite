import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // works from any folder, such as GitHub Pages' /creative-suite/
  plugins: [react(), tailwindcss()],
  // ffmpeg starts its own worker by relative URL, which pre-bundling breaks
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg'] },
})

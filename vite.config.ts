import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Writes sw.js with the list of built files in it. */
const serviceWorker: Plugin = {
  name: 'service-worker',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/'))
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const FILES = ${JSON.stringify(files)}\n${readFileSync('src/sw.js', 'utf8')}` })
  },
}

export default defineConfig({
  base: './', // works from any folder, such as GitHub Pages' /creative-suite/
  plugins: [react(), tailwindcss(), serviceWorker],
  // ffmpeg starts its own worker by relative URL, which pre-bundling breaks
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg'] },
})

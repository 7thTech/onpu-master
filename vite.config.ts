import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
const base = (process.env.ONPU_BASE_PATH ?? '').replace(/\/+$/, '') + '/'

export default defineConfig({
  base,
  plugins: [
    react(), tailwind(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        id: base, scope: base, name: 'おんぷマスター', short_name: 'おんぷマスター', lang: 'ja',
        description: '楽譜とピアノのきほんを学ぶ音楽アプリ',
        start_url: base, display: 'standalone', background_color: '#f7f7fc', theme_color: '#f7f7fc',
        icons: [
          { src: base + 'icons/app-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: base + 'icons/app-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,txt}'] }
    })
  ],
  build: { rollupOptions: { output: { manualChunks(id) {
    if (id.includes('/node_modules/vexflow/')) return id.endsWith('/glyphs.js') ? 'smufl' : 'notation'
    if (id.includes('/node_modules/recharts/')) return 'charts'
    if (/\/node_modules\/(dexie|zod)\//.test(id)) return 'storage'
  } } } },
  test: { include: ['src/**/*.test.ts'] }
})
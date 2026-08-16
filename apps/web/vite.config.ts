import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  resolve: {
    alias: {
      '@core': resolve('../../packages/core/src'),
      '@shared': resolve('../../packages/shared/src'),
      // Same seam apps/desktop resolves to its IPC-backed client — here it
      // points at the fetch()+IndexedDB+OPFS-backed implementation instead.
      // packages/core never changes for this to work.
      '@platform/api': resolve('src/lib/platformApi.ts')
    }
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'e-reader',
        short_name: 'e-reader',
        description: 'A modern, beautiful, distraction-free ebook reader',
        theme_color: '#1a1a1e',
        background_color: '#1a1a1e',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        // App shell only — book bytes live in OPFS (managed by platformApi,
        // not the service worker) and API responses are never meant to be
        // cached blindly (auth/sync correctness matters more than offline
        // reads of stale server data here).
        globPatterns: ['**/*.{js,css,html,svg}']
      }
    })
  ],
  server: {
    port: 5174
  }
})

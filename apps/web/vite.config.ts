import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteStaticCopy } from 'vite-plugin-static-copy'

// fast-glob (used internally by vite-plugin-static-copy) requires
// forward-slash paths even on Windows — path.resolve() returns
// backslash-separated paths there, which silently match nothing.
const posix = (p: string): string => resolve(p).replace(/\\/g, '/')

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
    // pdf.js needs these at runtime to render CID-keyed fonts (CJK, Arabic,
    // etc.) and to substitute standard fonts for non-embedded ones — without
    // them it fails silently and just renders no glyphs for affected pages,
    // while everything else about the page (canvas size, other pages) looks
    // fine. See usePdfDocument.ts/useCoverGenerator.ts for the matching
    // cMapUrl/standardFontDataUrl options.
    viteStaticCopy({
      targets: [
        { src: posix('../../node_modules/pdfjs-dist/cmaps/*'), dest: 'pdf-assets/cmaps', rename: { stripBase: true } },
        {
          src: posix('../../node_modules/pdfjs-dist/standard_fonts/*'),
          dest: 'pdf-assets/standard_fonts',
          rename: { stripBase: true }
        },
        { src: posix('../../node_modules/pdfjs-dist/wasm/*'), dest: 'pdf-assets/wasm', rename: { stripBase: true } }
      ]
    }),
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

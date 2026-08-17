import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

// fast-glob (used internally by vite-plugin-static-copy) requires
// forward-slash paths even on Windows — path.resolve() returns
// backslash-separated paths there, which silently match nothing.
const posix = (p: string): string => resolve(p).replace(/\\/g, '/')

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('../../packages/shared/src'),
        '@main': resolve('src/main')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('../../packages/shared/src')
      }
    },
    build: {
      // Sandboxed preload scripts run through Electron's sandbox loader, which
      // only understands CommonJS — an ESM preload throws "Cannot use import
      // statement outside a module" at runtime despite building cleanly.
      rollupOptions: {
        output: {
          format: 'cjs',
          entryFileNames: '[name].js'
        }
      }
    }
  },
  renderer: {
    base: './',
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@core': resolve('../../packages/core/src'),
        '@shared': resolve('../../packages/shared/src'),
        // The one seam packages/core code imports through — desktop resolves
        // it to the IPC-backed client; a future web client resolves the same
        // specifier to a fetch()-backed one, with no change to core's code.
        '@platform/api': resolve('src/renderer/src/lib/platformApi.ts')
      }
    },
    plugins: [
      react(),
      tailwindcss(),
      // pdf.js needs these at runtime to render CID-keyed fonts (CJK,
      // Arabic, etc.) and to substitute standard fonts for non-embedded
      // ones — without them it fails silently and renders no glyphs for
      // affected pages while everything else looks fine. See
      // usePdfDocument.ts/useCoverGenerator.ts for the matching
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
      })
    ],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html')
        }
      }
    },
    worker: {
      format: 'es'
    }
  }
})

import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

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
    plugins: [react(), tailwindcss()],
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

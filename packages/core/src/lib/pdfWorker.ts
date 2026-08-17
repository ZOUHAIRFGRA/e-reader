import * as pdfjs from 'pdfjs-dist'
// Vite's `?worker` import bundles the worker so it works under file:// in production.
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker'
// pdf.js's TextLayer emits DOM structure that only positions correctly against
// its own stylesheet (per-span transforms driven by CSS custom properties it sets).
import 'pdfjs-dist/web/pdf_viewer.css'

pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker()

export { pdfjs }

// Copied into each app's build output alongside index.html by
// vite-plugin-static-copy (see electron.vite.config.ts / vite.config.ts).
// Required for CID-keyed fonts (CJK, Arabic, etc.) and non-embedded font
// substitution — without them pdf.js fails silently and just renders no
// glyphs for affected pages, rather than throwing.
export const PDF_CMAP_URL = `${import.meta.env.BASE_URL}pdf-assets/cmaps/`
export const PDF_STANDARD_FONT_DATA_URL = `${import.meta.env.BASE_URL}pdf-assets/standard_fonts/`
// pdf.js decodes JBIG2/JPEG2000-compressed page images (the norm for
// scanned books, incl. most scanned Arabic texts) via WASM modules loaded
// from this URL. Without it, decoding fails silently and those pages
// render fully blank — everything else about the page looks fine.
export const PDF_WASM_URL = `${import.meta.env.BASE_URL}pdf-assets/wasm/`

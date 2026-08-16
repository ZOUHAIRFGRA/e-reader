import * as pdfjs from 'pdfjs-dist'
// Vite's `?worker` import bundles the worker so it works under file:// in production.
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker'
// pdf.js's TextLayer emits DOM structure that only positions correctly against
// its own stylesheet (per-span transforms driven by CSS custom properties it sets).
import 'pdfjs-dist/web/pdf_viewer.css'

pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker()

export { pdfjs }

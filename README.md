# e-reader

A modern, beautiful, distraction-free ebook reader. Started as a local-first Electron desktop app; now also a synced PWA so the same library/progress/highlights follow you to a phone or browser. Free, no ads, no third-party accounts.

## Status

**Phase 1: Library + PDF reader — done and verified working.**
**Phase 2: EPUB reader — done and verified working.**
**Phase 3: Bookmarks + highlights/notes — done and verified working.**
**Phase 4: Persistent PDF highlight overlays — done and verified working.**
**Phase 5: Two-page facing (spread) mode for PDF — done and verified working.**
**Phase A: monorepo restructuring (desktop/core/shared split) — done and verified working.**
**Phase B: self-hosted backend — auth + metadata sync API — done and verified working.**
**Phase C: file (blob) sync — done and verified working.**
**Phase D: PWA web client — done and verified working.**
**Phase E: desktop sync integration — done and verified working.**
**Phase F: production hardening — Docker Compose/Caddy verified together, `.env` handling, tested backup script — done. Actual VPS deployment with a real domain hasn't happened yet.**

- Library: grid/list view, search, sort, drag-and-drop import, native file picker, continue-reading rail, empty states
- PDF reader: virtualized continuous-scroll rendering via pdf.js, native text selection via a real pdf.js text layer, auto-hiding immersive chrome, progress bar, optional two-page spread mode (toggle in the top bar, or set as default in Settings) that pairs pages like an open book with the cover shown alone
- EPUB reader: epub.js paginated rendition with spread support, theme (light/sepia/night) and typography (font size/family/line-height/margin/justify) controls from Settings, table-of-contents panel
- Bookmarks: add-at-current-position button and a bookmarks panel (navigate/delete) shared across both formats — PDF bookmarks store a page index, EPUB bookmarks store a CFI
- Highlights & notes: select text in either format to get a floating color-picker toolbar (highlight or attach a note); a shared panel lists everything with navigate/delete. EPUB highlights render as real inline overlays (re-applied on every page render); PDF highlights draw as persistent colored overlays too, positioned from normalized quad rects captured at selection time so they stay aligned across zoom/resize
- Reading position is saved on every page change/relocation and restored on reopen — page + scroll offset for PDF, CFI (with href/percent fallback) for EPUB
- Metadata auto-extracted on import for both formats; real first-page thumbnail covers for PDFs, embedded cover art for EPUBs (gradient placeholder shown only until a real cover lands, or if extraction fails)
- SQLite database (books, reading_progress, bookmarks, annotations, shelves) via drizzle-orm + better-sqlite3
- Secure Electron defaults: context isolation, sandboxed preload, no node integration, CSP, `book://`/`cover://` custom protocols (no raw filesystem paths ever cross into the renderer)
- Self-hosted sync backend (`apps/server`): email/password auth, `/sync/pull` + `/sync/push` for books/progress/bookmarks/annotations, plus content-addressed file (blob) storage — `PUT`/`HEAD`/`GET` `/blobs/:hash`, deduplicated globally by sha256, Range-request support for resumable downloads.
- PWA web client (`apps/web`): the same library/reader/settings UI as desktop (unmodified `packages/core`), backed by IndexedDB + OPFS instead of SQLite + local files — pulls/pushes on login and after every mutation, books download on demand the first time they're opened on a given device.
- Desktop sync (opt-in, via Settings → Account & sync): the desktop app can now connect to the same backend and share a library with the web client — sign in, "Sync now" on demand, or let it sync automatically every 5 minutes in the background. Signing in is entirely optional; with no account connected, desktop behaves exactly as it always has, fully offline.

**Not yet built** (see the phased plan below): themes beyond dark for the app chrome, keyboard shortcuts panel, packaging/installer polish.

## Requirements

- Node.js **22.13+** (or 24 LTS, recommended — matches Electron's bundled runtime and avoids the `pdfjs-dist` engine warning)
- Windows: Visual Studio Build Tools with the Windows SDK, only needed if `better-sqlite3`'s prebuilt N-API binary doesn't match your platform/arch (it ships prebuilds for win32/darwin/linux x64+arm64, so this is rarely needed)

## Setup

```bash
npm install
npm run dev
```

There is no `postinstall` native rebuild step — `better-sqlite3` v13 ships N-API prebuilt binaries that work across Node/Electron versions without recompiling, so none is needed for normal development.

### Windows SDK note

If you ever do need to rebuild a native module on Windows and hit `MSB8036: Windows SDK version ... was not found`, your registry has an SDK version registered that isn't actually installed. Either install the matching SDK via Visual Studio Installer, or force the build to target whichever SDK version *is* present by adding to the module's `binding.gyp`:

```json
"target_defaults": { "msvs_windows_target_platform_version": "10.0.XXXXX.0" }
```

## Scripts

Run from the repo root — they delegate to the `@e-reader/desktop` workspace via `npm run <script> -w @e-reader/desktop`:

| Command | Description |
|---|---|
| `npm run dev` | Start the desktop app in development mode (hot reload) |
| `npm run build` | Type-check and build the desktop app for production |
| `npm run build:win` | Build + package a Windows installer (NSIS + portable) |
| `npm run typecheck` | Type-check the desktop app's main, preload, and renderer (renderer typecheck also covers `packages/core` and `packages/shared`, since they're compiled as source into it) |
| `npm run db:generate` | Generate a drizzle migration from schema changes (schema is currently applied via hand-written bootstrap SQL in `apps/desktop/src/main/db/migrate.ts`, not generated migrations) |

## Architecture

This is an npm workspaces monorepo — one shared UI core, consumed by both the Electron desktop app and a PWA web client:

```
apps/
  desktop/            Electron client
    src/main/         Window, DB, file import, IPC handlers, book://+cover:// protocols
    src/preload/       contextBridge API surface exposed to the renderer as window.api
    src/renderer/src/  Desktop-only shell: App.tsx, router.tsx (createHashRouter), TitleBar/Sidebar chrome,
                        and platformApi.ts — the IPC-backed implementation of the @platform/api seam
  server/             Self-hosted sync backend (Fastify + Postgres) — auth + /sync/pull + /sync/push +
                      /blobs/:hash. Verified standalone; not called by the desktop app yet (Phase E)
  web/                PWA client — fetch()+IndexedDB+OPFS-backed implementation of the same seam.
                      Verified end-to-end against the real backend; not yet synced with desktop (Phase E)
packages/
  core/               Platform-agnostic library/reader UI — pages, components, hooks, stores. Never imports
                       Electron or browser-only APIs directly; reaches the host platform only through @platform/api
  shared/             Types and IPC/sync contracts imported by every app and package (Book, Annotation,
                       ProgressPayload, EReaderApi, ipc-channels, …)
```

- **The `@platform/api` seam**: `packages/core` code imports `{ api, unwrap }` from the bare specifier `@platform/api` everywhere it needs to talk to the host platform — never a concrete path. Each app's bundler resolves that specifier differently via `resolve.alias` (see `apps/desktop/electron.vite.config.ts`): desktop points it at `apps/desktop/src/renderer/src/lib/platformApi.ts` (`window.api`, IPC-backed, unchanged from before the restructure). A future web client will point the same specifier at a `fetch()`+IndexedDB-backed implementation — no `packages/core` code changes when that lands, since it only ever sees the interface (`EReaderApi` in `packages/shared/src/types/api.ts`), not which platform implements it. `packages/core` and `packages/shared` have no build step — every app compiles them as source directly, the same way electron-vite already did for `@renderer`/`@shared` before the split.
- **IPC contract**: every channel lives in `packages/shared/src/ipc-channels.ts`; the full typed API shape is `EReaderApi` in `packages/shared/src/types/api.ts`. Preload only exposes this fixed surface — no generic `invoke(channel, …)` passthrough.
- **Security**: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. Renderer never receives a filesystem path — `book:get`/`book:getUrl` returns a `book://<id>` URL that main resolves through the database.
- **Data location**: `%APPDATA%/e-reader` by default (portable mode via `--data-dir=<path>` flag, `EREADER_DATA_DIR` env var, or a writable `data/` folder next to the executable).
- **PDF rendering**: `pdfjs-dist`, virtualized with `@tanstack/react-virtual` so only visible pages render to canvas; render tasks are cancelled on scroll/unmount to avoid pdf.js's classic overlapping-render flicker.
- **PDFs are loaded as bytes, not streamed from `book://`**: pdf.js only uses its `fetch()`-based network stream for `http`/`https`/`blob`/`data` URLs — for any other scheme (including our privileged `book://`) it silently falls back to an `XMLHttpRequest`-based stream, which Chromium then blocks under CORS with no way to allow it via privileged-scheme registration. So both the reader and the cover generator pull the whole file via `book:getBytes` (already needed for EPUB) and hand pdf.js an in-memory `Uint8Array` instead. This trades the plan's original HTTP-Range partial-loading for correctness; revisit if very large PDFs need it.
- **PDF covers are rendered client-side**: main has no `<canvas>`, so on import it emits `cover:needed`; the renderer (already running pdf.js) renders page 1 to an offscreen canvas, encodes WebP, and uploads the bytes back via `library:saveCover`.
- **EPUB loading**: also via `book:getBytes` (an `ArrayBuffer`, not a URL) — epub.js's own URL-loading path fights with custom Electron protocols the same way pdf.js's does. `ePub(arrayBuffer)` → `book.renderTo(element, { flow: 'paginated', spread: 'auto' })`.
- **EPUB position tracking**: `rendition.on('relocated', ...)` gives the CFI, spine href, and (once `book.locations.generate()` finishes in the background) a percent. Restoring wraps `rendition.display(cfi)` in try/catch with an href fallback, since a CFI from a re-imported or edited file can throw rather than just fail to resolve.
- **EPUB chrome auto-hide**: epub.js renders into an iframe per spine item, so the reader's global keydown listener never sees page-turn keys from inside it — `EpubReader` also attaches `rendition.on('keyup', …)` directly.
- **Bookmarks work across two different position models via one trigger**: the toolbar button doesn't know page/CFI details for either format — it just bumps `bookmarkRequestId` in the reader store. `PdfReader` and `EpubReader` each watch that counter and add a bookmark using whatever position data they already track locally (current page for PDF, latest relocated CFI for EPUB). `BookmarksPanel` itself is a dumb, format-agnostic list; each reader supplies its own `onNavigate`.
- **`ReaderPage` clears `book`/`progress` state on every `bookId` change, not just the reader store**: leaving the previous book's data in place until the new fetch resolves meant the *previous* format's reader briefly rendered under the *new* book's id — e.g. navigating from a PDF to an EPUB could add a page-indexed bookmark to the EPUB's row before `EpubReader` ever mounted. A ref-tracked "is this fetch still current" guard also drops a stale response if the user navigates again before it resolves.
- **PDF text selection needs a real text layer**: `PdfPage` renders pdf.js's `TextLayer` (positioned via its `setLayerDimensions` helper and the `.textLayer` rules from `pdfjs-dist/web/pdf_viewer.css`) absolutely over the canvas — invisible text spans that make native browser selection, and therefore highlighting, possible. Without it there's nothing for `window.getSelection()` to select.
- **EPUB selection happens inside an iframe**: `rendition.on('selected', (cfiRange, contents) => …)` gives the CFI directly, but `contents.window.getSelection()` is needed for the text and `contents.document.defaultView.frameElement.getBoundingClientRect()` to translate the in-iframe selection rect into page coordinates for the floating toolbar.
- **EPUB highlights are re-applied on every `rendered` event**: epub.js's `rendition.annotations.highlight()` overlays are per-view and vanish on each page turn/reflow, so `EpubReader` replays every saved highlight each time a section renders rather than once on mount.
- **PDF highlight overlays are normalized quad rects, not pixel coordinates**: `PdfReader`'s `handleMouseUp` captures `range.getClientRects()` for the selection, converts each to a fraction (0–1) of the page container's own bounding box, and stores that array as `pdfRects` on the annotation (`pdf_rects_json` column). `PdfPage` re-expands those fractions against its own current rendered size, so overlays stay pixel-aligned across zoom, container resize, and reload without ever storing absolute coordinates.
- **PDF spread mode groups pages into virtualizer rows, not individual pages**: when `viewMode === 'spread'`, `PdfReader` builds a `rows: number[][]` array — the cover (page 1) alone, then `[1,2]`, `[3,4]`, … — and the `@tanstack/react-virtual` virtualizer is keyed on row count instead of page count, with row height as the max of its 1–2 pages' rendered heights. A `pageToRow` map translates page-indexed state (saved position, bookmarks, highlight navigation) to the right row to scroll to, since those all still track absolute page index, not row index.
- **`electron-vite`'s `externalizeDepsPlugin` reads the *workspace-local* `package.json`, not the repo root's**, to decide which packages stay `require()`'d instead of bundled into the main process. After the monorepo split, `apps/desktop/package.json` needs its own full `dependencies` list (not just the root's) — leaving it empty caused native/CJS packages like `better-sqlite3` to get bundled inline instead of externalized, and Rollup can't safely rewrite their internal `require()` calls, producing a runtime `ReferenceError: require is not defined in ES module scope` (the output `.js` is parsed as ESM because the nearest `package.json` says `"type": "module"`).
- **Electron infers the app name — and therefore `app.getPath('userData')` — from the nearest `package.json`'s `"name"` field**: after the split, that became the scoped workspace name `@e-reader/desktop`, which silently pointed the app at a brand-new empty `%APPDATA%/@e-reader/desktop` profile instead of the real `%APPDATA%/e-reader` one, making the entire library look wiped. Fixed with an explicit `app.setName('e-reader')` at the top of `apps/desktop/src/main/index.ts`, before any `app.getPath()` call.
- **Tailwind v4's automatic content detection scans outward from the build tool's own root — `apps/desktop` or `apps/web`, whichever is building — and never reaches `packages/core`**, a workspace *sibling*, not a descendant. This sat latent through Phase A: classes used only in `packages/core` files, and not coincidentally duplicated in one of the handful of files each app keeps locally (`App.tsx`, `Sidebar.tsx`, …), generated *no CSS at all* — not overridden, just never emitted — while classes that happened to also appear in those local files worked fine, which is what made this so easy to miss. Surfaced later as book covers rendering at raw image size (or collapsing to nothing) instead of the intended fixed card size. Fixed with a single `@source '../**/*.{ts,tsx}';` in `packages/core/src/styles/globals.css` — `@source` paths resolve relative to the file that declares them, not the build root, so this one line fixes both apps at once since they both `@import` the same physical file.

## Self-hosted backend (`apps/server`)

A Fastify + Postgres API for account/library sync, meant to run on your own VPS via Docker Compose — not a third-party service.

### Running it locally

```bash
docker compose up -d postgres          # Postgres only, for local dev against `npm run server:dev`
npm run server:db:generate             # regenerate drizzle/*.sql after a schema.ts change (already generated once)
npm run server:create-user -- you@example.com yourpassword   # the only way to create an account — no public signup route
npm run server:dev                     # tsx watch, applies pending migrations on boot, listens on :3001
```

Or run the whole stack (Postgres + API + Caddy) in containers:

```bash
docker compose up -d --build
```

Every secret (`POSTGRES_PASSWORD`, `COOKIE_SECRET`, `WEB_ORIGIN`) has a dev-only fallback baked into `docker-compose.yml`, so this works with zero setup locally. See `.env.example` for what each one does and how to generate real values — that's the only file you need to fill in before deploying (copy it to `.env`, which is gitignored).

### Endpoints

| Endpoint | Auth | Notes |
|---|---|---|
| `POST /auth/login` | — | `{ email, password }` → sets an httpOnly session cookie. Rate-limited (10/min). |
| `POST /auth/logout` | session cookie | Destroys the session server-side and clears the cookie. |
| `GET /auth/me` | session cookie | Returns the current user, or 401. |
| `GET /sync/pull?since=<epoch-ms>` | session cookie | Rows across books/progress/bookmarks/annotations changed since `since` (omit or `0` for a full sync), plus a `serverTime` the client should store as its next cursor. |
| `POST /sync/push` | session cookie | `{ books?, progress?, bookmarks?, annotations? }` — upserts each row; returns per-row `inserted`/`updated`/`skipped_stale`. |
| `PUT /blobs/:hash` | session cookie | Body is the raw file bytes (`Content-Type: application/octet-stream`); `:hash` is the file's lowercase hex sha256, matching the `fileHash` already computed on import client-side. Streamed straight to disk while hashing — rejects with 400 if the uploaded bytes don't actually hash to `:hash`. A second upload of an already-stored hash is a no-op (`{ deduped: true }`), so re-uploading the same book from another device costs one hash computation, not another full write. |
| `HEAD /blobs/:hash` | session cookie | Cheap existence check before uploading — `200` + `Content-Length` if already stored (and owned by the caller), `404` otherwise. |
| `GET /blobs/:hash` | session cookie | Streams the file back, with `Range` header support (`206 Partial Content`) for resumable/partial downloads. |

There is deliberately no `/auth/signup` endpoint — this is a personal/small-household server, not a multi-tenant product, so an open registration route on a public HTTPS port would be attack surface with no upside. Accounts are created with `npm run server:create-user`.

### Design decisions

- **Built and verified standalone first**: this phase tested the API with curl + a full local Postgres, then rebuilt in the real Docker image and re-verified against the same data, before any client existed to call it. The web client (Phase D) now calls it for real; the desktop app still doesn't (Phase E).
- **Session cookies, not JWT**: an opaque token in a `sessions` table, checked on every request, httpOnly, `secure: true`, `sameSite: 'none'`. The `secure`+`none` combination (rather than the more conservative `lax`) is required, not just stricter-than-needed: a cross-origin `fetch()` — which is what every client here uses, since the web app and API are different origins even in local dev — only ever sends a `SameSite=Lax` cookie on top-level navigations, never on XHR/fetch, so `Lax` silently drops the session on every sync call. `Secure` still works over plain `http://localhost` because Chrome treats `localhost` as a secure context.
- **Last-write-wins by `updatedAt`**, per row, inside a transaction: `POST /sync/push` reads each row's current state before deciding to insert/update/skip — not a single conditional `ON CONFLICT` clause. Slightly more round trips, much easier to verify correct; fine at the row volumes a personal library actually produces (dozens to low hundreds per push, not a high-concurrency hot path). Documented as a real simplification versus a CRDT — good enough for one user across a handful of devices, not a multi-writer product.
- **Soft-delete tombstones, not a delete endpoint**: syncable rows carry a `deletedAt` column instead. `POST /sync/push` treats "delete" as just another upsert with `deletedAt` set, and `GET /sync/pull` returns those rows like any other change so other devices know to remove them locally. Keeps push a single uniform path per table instead of a parallel delete API.
- **Client-generated ids are reused as-is server-side** (`books.id`, `bookmarks.id`, `annotations.id` are the same nanoids the desktop app already generates locally) — no id-remapping layer between client and server rows.
- **bcryptjs over a native-binding hasher**: pure JS, zero Docker build/cross-compile concerns — the same reasoning that favored `better-sqlite3`'s N-API prebuilds over rebuilding native modules earlier in this project, just resolved the other direction (avoid the native dependency entirely, since nothing here needs its speed).
- **Built with `tsup`/esbuild instead of raw `tsc` for production**, specifically to avoid Node's strict ESM resolver requiring explicit `.js` extensions on every relative import (`moduleResolution: "NodeNext"`) — bundling sidesteps that constraint entirely and matches the Vite/esbuild-family tooling already used elsewhere in this project. `tsc --noEmit` (via `npm run typecheck -w @e-reader/server`) still gates correctness; it just isn't what produces the runtime artifact.
- **`apps/server/Dockerfile` builds from repo root as its context**, copying in only `apps/server` + `packages/shared` (not `apps/desktop`/`apps/web`) — `npm ci` only installs what those two workspaces actually need, so the API image never pulls in Electron, pdf.js, or any other desktop-only dependency.
- **Blobs are deduplicated globally by content hash, not scoped per user** — the same PDF uploaded by two different accounts is stored once. A blob's bytes carry no ownership of their own, so `GET`/`HEAD /blobs/:hash` separately check that the requesting user actually owns a `books` row with a matching `fileHash` before serving anything; otherwise a valid session alone would let you fetch any blob on the server just by knowing (or guessing) its hash. `PUT` has no such check — uploading under a hash you don't yet own a book row for is harmless, since the server verifies the real content hash server-side regardless of who sends it.
- **No blob garbage collection yet**: deleting every book that references a given hash doesn't reclaim its bytes on disk. Fine at personal scale (verified this phase with a handful of KB-sized test files, not real usage volume); worth adding a refcount or periodic sweep before this ever holds a meaningful number of orphaned files.
- **Streamed, not buffered**: both `PUT` (via a custom `application/octet-stream` content-type parser that hands Fastify the raw stream instead of letting it buffer the whole body into memory first) and `GET` (via `fs.createReadStream`, with real `Range` slicing) avoid holding a full book's bytes in memory — the thing that mattered enough on the client side to make `usePdfDocument` load whole files instead (see above); the same constraint applies server-side once files start running into the hundreds of MB.

## PWA web client (`apps/web`)

The `@platform/api` seam from Phase A's restructure, exercised by a second real implementation for the first time: `apps/web` renders the exact same `packages/core` UI as desktop — same `LibraryPage`, `PdfReader`, `EpubReader`, spread mode, highlight overlays, settings — with zero changes to that code. Everything platform-specific lives in `apps/web/src/lib/`.

### Running it locally

```bash
docker compose up -d postgres api   # or the full stack — see the backend section above
npm run web:dev                     # Vite on :5174
```

Sign in with an account created via `npm run server:create-user` (the same account works on desktop too — accounts aren't per-client).

### How it's built

- **`platformApi.ts`** implements `EReaderApi` against three things instead of Electron IPC: **IndexedDB** (via `idb`) for books/progress/bookmarks/annotations/settings, **OPFS** (`navigator.storage.getDirectory()`) for the actual book bytes, and `fetch()` against the Phase B/C backend for auth and sync. `packages/core` never sees any of this — it only ever calls `api.library.list()`, `api.book.getBytes()`, etc., same as on desktop.
- **Sync happens on login and after every mutation**: `pull()` fetches everything changed since a stored cursor and merges it in (last-write-wins by `updatedAt`, same rule the server itself uses); `push()` currently sends *all* local rows unconditionally rather than tracking which ones are actually dirty — simple and correct, if not maximally efficient, since the server's own LWW check makes over-pushing harmless. Real dirty-tracking is a reasonable follow-up once push payload size actually matters.
- **Books download on demand**: a book row can exist in the library (synced from another device) before its bytes do. `book.getBytes()` checks OPFS first; on a miss it fetches `GET /blobs/:fileHash` and caches the result in OPFS for next time — this is what makes "open on your phone something you only ever imported on desktop" work now that Phase E connects desktop to the same backend.
- **Import has no real metadata extraction yet** — unlike desktop's pdf.js/epub.js-backed parsers, an imported file's title is just its filename minus the extension, and no cover is generated. The import *pipeline* (hash, OPFS write, IndexedDB row, sync push) is fully built and verified; wiring in real parsing is a follow-up, not an architectural gap.
- **A seam violation surfaced and got fixed while building this**: `useDropImport.ts` (in `packages/core`) called `window.dropFiles.getPathForFile()` directly — an Electron-only preload global that doesn't exist in a browser tab, bypassing `@platform/api` entirely. It went unnoticed through Phase A because that phase only had one implementation to test against. Fixed by adding `resolveDroppedFiles(files: File[]): string[]` to the seam itself — desktop's version resolves real filesystem paths via that same global (now properly encapsulated behind `platformApi.ts` instead of leaking into `packages/core`), web's version registers each dropped `File` under a synthetic `webfile://<id>` key that `importPaths()` looks back up, since the shared `EReaderApi.library.importPaths` signature takes string paths (modeled on Electron's native-path world) rather than `File` objects.
- **Manifest + service worker via `vite-plugin-pwa`** (`generateSW`-style, app-shell precaching only) rather than hand-rolled Workbox config. The service worker deliberately doesn't cache API responses — sync/auth correctness matters more than offline reads of a response that might already be stale by the time it'd be served from cache.

### Verification

Tested against the real backend (not a mock): login with a session cookie that actually round-trips cross-origin, `/sync/pull` correctly merging server-side rows created via curl in earlier phases into a fresh IndexedDB, opening a book that triggers a real `GET /blobs/:hash` download and caches it in OPFS (confirmed via the network tab — a fake, non-PDF test blob correctly produced a "Failed to load PDF: Invalid PDF structure" error from pdf.js itself, i.e. everything up to and including handing real bytes to pdf.js worked; the parse failure was the test fixture, not the code), and a settings change surviving a full page reload by reading straight out of IndexedDB. Real end-to-end file import (via the native browser file picker) wasn't exercised in this pass — the automated browser tooling used for verification can't drive a native OS file dialog — but the same `importFiles()` code path is what both the picker and drag-and-drop call, and drag-and-drop's own seam (`resolveDroppedFiles`) was verified structurally via typecheck across both platform implementations.

## Desktop sync integration

Wires the desktop app into the exact same backend the web client (Phase D) already talks to — same accounts, same `/sync/pull`/`/sync/push`. `EReaderApi` gained `auth` (`getStatus`/`login`/`logout`) and `sync` (`now`) namespaces for this, implemented for real on both platforms: desktop via new IPC channels backed by a main-process sync client, web by folding what used to be a standalone `authClient.ts` into `platformApi.ts` so both platforms now go through the same seam.

### Where sync lives on desktop

- **`apps/desktop/src/main/sync/store.ts`** persists `{ backendUrl, email, token, cursor }` to a new `sync.json` file (parallel to `settings.json`, deliberately separate) — the raw session token never crosses into the renderer the way `Settings` does via `settings:get`; only `{ backendUrl, email }` is ever exposed to the UI, via `auth:getStatus`.
- **`httpClient.ts`** hand-rolls the one piece a browser gives you for free: Node's `fetch` has no cookie jar, so the session token captured from login's `Set-Cookie` (via `Response.headers.getSetCookie()`) is stored and resent as a plain `Cookie` header on every subsequent request.
- **`syncEngine.ts`** mirrors `apps/web/src/lib/sync.ts`'s pull/push logic, adapted to synchronous `better-sqlite3` + `Date` columns instead of async `idb` + epoch-ms numbers.
- **A background timer** (`setInterval`, 5 minutes) calls `sync.now()` automatically whenever a backend is configured and a session exists — a no-op forever otherwise, which is what keeps sync fully additive: with no account connected (the default), desktop behaves exactly as it did before any of this existed.
- **UI lives in `packages/core`'s `SettingsPage`** (`AccountSection.tsx`) — shared between desktop and web via the same `api.auth`/`api.sync` calls, even though the two platforms use it completely differently: web gates its *entire* UI behind being signed in (Phase D), desktop shows this as one optional settings section. Same three calls underneath either way.

### The scope decision this phase is built around

Desktop's SQLite schema has no soft-delete/tombstone columns (`bookmarksRepo.remove()` etc. do real `DELETE` statements) and every `books` row requires a local `filePath` (`NOT NULL`) — unlike the web client, desktop can't materialize a brand-new book row from a pull with no local file behind it, and can't produce a deletion tombstone for the server to relay to other devices. So, for this pass:

- **Push sends everything desktop has** (all books/progress/bookmarks/annotations, same "let the server's LWW check sort it out" simplification the web client uses) — this is what lets *other* devices (today, the web client) discover and download desktop's books.
- **Pull only applies updates to books/progress/bookmarks/annotations for books that already exist locally**, matched by id. A book that only exists remotely (imported on another device) doesn't appear on desktop yet — that would need desktop-side blob download reusing the existing import pipeline, a reasonable, scoped follow-up rather than something this pass needed to solve.
- **Pull never touches `filePath`/`fileName`/`fileSize`/`fileHash`/`format`** when updating an existing local book — those are the local file's own identity, and desktop's copy of them is the source of truth for *its* file, not whatever another device's metadata push says. Verified directly: pushing a remote title change for a real local book updated the title in place while `fileName`/`fileSize` stayed exactly as they were (the actual PDF's real name and byte size), confirming the exclusion works as intended rather than just being an intention.
- **Deletes only propagate one direction**: a book/bookmark/annotation deleted on the web client (which does support soft-delete tombstones) correctly disappears from desktop on the next pull; desktop itself still can't produce that tombstone when *it's* the one deleting something. Same asymmetry as the "no blob GC" and "no dirty-tracking" simplifications elsewhere in this project — documented, not hidden.

### Verification

Tested against the real Postgres-backed API from within the actual Electron app (via `window.api.auth.login`/`window.api.sync.now`, driven through `webContents.executeJavaScript`, the same methodology used throughout this project): login succeeded and persisted, a push of desktop's real local library — 6 books, 4 progress rows, 1 bookmark, 11 annotations, all genuine data from earlier phases' testing, not fixtures — landed correctly server-side (confirmed independently via curl), and a title change pushed from curl (simulating another device) correctly applied on the next `sync.now()` while the book's real local `fileName`/`fileSize` stayed untouched. The Settings page's new Account & sync section was confirmed rendering and functional via screenshot.

## Production hardening & deploy (`docker-compose.yml`, `Caddyfile`)

Everything through Phase E was verified against `localhost` — the API directly on `:3001`, never through Caddy. This phase closes that gap and hardens the compose stack for actually running on a VPS.

### Environment variables

Copy `.env.example` to `.env` (gitignored) and fill in real values — `docker-compose.yml` auto-loads it, nothing else to wire up:

| Variable | Purpose | Generate with |
|---|---|---|
| `POSTGRES_PASSWORD` | Postgres password | `openssl rand -base64 24` |
| `COOKIE_SECRET` | Signs session cookies (must be ≥32 chars) | `openssl rand -base64 32` |
| `WEB_ORIGIN` | CORS allowlist for the web client's origin(s), comma-separated | your real PWA URL, e.g. `https://reader.example.com` |

Changing `COOKIE_SECRET` after a real deploy invalidates every existing session — treat it like a password, not a config toggle you flip casually.

### What changed for production

- **`postgres` and `api` are now bound to `127.0.0.1` only** (`127.0.0.1:5433:5432`, `127.0.0.1:3001:3001`), not `0.0.0.0`. Caddy is the only service meant to be reachable from the public internet; reaching the API directly on `:3001` from outside the VPS would skip TLS entirely. Both are still reachable from the VPS itself, or over SSH port-forwarding, for debugging.
- **Caddy was actually verified this phase**, not just configured — `docker compose up -d --build` brings up all three services together, and both `/health` and a full login → `/auth/me` round-trip were confirmed working *through* Caddy on `:80`, not just hitting `api` directly like every prior phase's testing did.
- **Real domain + TLS**: edit `Caddyfile`, replacing `:80` with your actual domain:
  ```
  reader.example.com {
      reverse_proxy api:3001
  }
  ```
  DNS must already point the domain at the VPS's IP before Caddy can complete its Let's Encrypt HTTP challenge; once it does, Caddy provisions and renews the cert automatically — no other config needed.
- **Backups**: `scripts/backup.sh` dumps Postgres and archives the blob volume via `docker compose exec` against the running containers (so it doesn't need to know the compose project's volume-naming prefix). Tested against this project's real containers — produces a valid `pg_dump` and a tarball with the correct sharded blob directory structure. Run nightly via cron:
  ```
  0 3 * * * /path/to/e-reader/scripts/backup.sh >> /var/log/ereader-backup.log 2>&1
  ```
  This only writes to a local directory (`./backups` by default) — that's the raw material for a backup, not the backup itself. Copy `$BACKUP_DIR` somewhere off the VPS (rsync to another host, a cheap object-storage bucket) — a backup that dies with the VPS it's backing up isn't one.
- **Restore**: `gunzip -c backups/postgres-<ts>.sql.gz | docker compose exec -T postgres psql -U ereader ereader` for the database; `docker compose exec -T api tar xzf - -C /data/blobs < backups/blobs-<ts>.tar.gz` for blob storage. Not scripted (a restore is a rare, deliberate manual action, not something worth automating the same way a nightly backup is).
- **`restart: unless-stopped`** was already set on all three services from Phase B — confirmed appropriate here too: the stack comes back on its own after a VPS reboot without also fighting a manual `docker compose down`.

### Deploying via Dokploy

The backend is live at `https://api.e-reader.fouiguira.com`, deployed through [Dokploy](https://dokploy.com) (a self-hosted Heroku/Coolify-style PaaS) rather than by hand — Dokploy runs its own Traefik as the single TLS-terminating reverse proxy for everything on the box, which is exactly why `docker-compose.dokploy.yml` exists as a separate file: no Caddy service, no host-published ports, nothing fighting Dokploy's proxy for `:80`/`:443`. One Dokploy compose app runs all three services — `postgres`, `api`, and `web` (the PWA) — rather than a separate resource per service; simpler than juggling multiple Dokploy apps, and each service still gets its own domain assigned to its own container port.

- **Source**: this GitHub repo, branch `master`, auto-deploy on push
- **Compose path**: `docker-compose.dokploy.yml`
- **Environment variables** (set in Dokploy's UI, not in a committed `.env`):

  | Variable | Purpose |
  |---|---|
  | `POSTGRES_PASSWORD` | Postgres password |
  | `COOKIE_SECRET` | Signs session cookies (≥32 chars) |
  | `WEB_ORIGIN` | CORS allowlist — the PWA's own domain, e.g. `https://e-reader.fouiguira.com` |
  | `VITE_API_URL` | The API's own domain, e.g. `https://api.e-reader.fouiguira.com` — **used as a Docker build ARG for the `web` service, not a runtime env var** (see below) |

- **Domains**: `api.e-reader.fouiguira.com` → `api` service, container port `3001`; the PWA's domain → `web` service, container port `80` (nginx). Both HTTPS, both Let's Encrypt via Dokploy.

**`VITE_API_URL` needs care**: Vite inlines `VITE_*` variables into the built JS at build time, so `docker-compose.dokploy.yml`'s `web` service passes it through as a `build.args` entry (`${VITE_API_URL}`) rather than under `environment:` — a value set the normal way would be invisible to the build and the app would silently fall back to the same-origin default in `apps/web/src/lib/config.ts`. Dokploy's own environment-variable substitution into the compose file (the same mechanism `POSTGRES_PASSWORD` etc. already rely on) is what gets it from "a variable set in Dokploy's UI" into the build — no separate Docker-level "Build Args" field needed, since this isn't a standalone Dokploy Dockerfile app.

**`apps/web`'s image**: multi-stage — `node:22-alpine` builds with `npm run build -w @e-reader/web` (pulling in `packages/core` + `packages/shared` as source, same pattern as `apps/server/Dockerfile`), then `nginx:1.27-alpine` serves the static output. `apps/web/nginx.conf`: `/assets/*` (Vite's content-hashed output) gets `Cache-Control: immutable` for a year; `index.html` and `sw.js` are explicitly `no-cache`, since those are exactly the two files a deployed update needs a returning visitor to re-fetch — caching the service worker itself would defeat its own job of delivering updates. Verified locally, including through the actual merged compose file (not just a standalone `docker build`): the image builds, nginx serves `index.html`/`manifest.webmanifest`/`sw.js` with `200`s, and the built JS bundle actually contains the baked-in API URL (confirmed by grepping the output bundle for it, both via a direct `docker build --build-arg` and via `docker compose -f docker-compose.dokploy.yml build web` with the same variable supplied as an env var).

## Known limitations / next steps

- Desktop can't yet discover/download books that only exist on another device (see above) — it can only sync progress/bookmarks/annotations/metadata for books it already has locally, and deletes only propagate one direction (web → desktop, not the reverse). Both need desktop-side soft-delete support and blob download to close.
- The backend is live in production (via Dokploy, see above) and confirmed healthy; the PWA web client's image is built and verified locally (including through the real merged compose file) but not deployed yet — it needs a domain assigned in Dokploy and `WEB_ORIGIN`/`VITE_API_URL` set once that domain is chosen.
- No uptime monitoring and no broad API rate limiting (only `/auth/login` is rate-limited) — reasonable next hardening steps, not built this phase.
- Restore from backup is a documented manual procedure, not a script — deliberately, since it's a rare, high-stakes action better done deliberately than automated.
- Web import has no real metadata extraction (title = filename) and doesn't generate covers (see above).
- `push()` sends every local row on every sync rather than tracking dirty rows — correct, not maximally efficient (see above).
- No blob garbage collection (see above) — orphaned blobs from deleted books just sit on disk.
- `shelves`/`book_shelves` aren't part of the sync schema yet (the desktop app's local shelves tables predate any UI that uses them, so they were left out of Phase B/C's scope).
- No app-chrome themes beyond dark.
- No cMap/standard-fonts bundling yet, so some CJK or Type1-font PDFs may render blank text (the pages themselves render fine).
- No packaged installer has been produced yet — `npm run build:win` should work but hasn't been run end-to-end.
- Whole-file loading (see above) means a very large PDF or EPUB is held fully in memory rather than range-streamed; fine up to at least a few hundred MB, worth revisiting for gigabyte-scale scanned books.
- EPUB `book.locations.generate()` runs in the background after the rendition mounts; percent-based progress is approximate (falls back to the current spine-relative percentage) until it finishes.

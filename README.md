# RupeeStory — UPI Wrapped

A **100% client-side, zero-upload** UPI & bank statement analyzer that transforms PhonePe, Google Pay, Paytm, Google Takeout, and bank exports into **15 shareable 9:16 Wrapped story cards** and an interactive spending dashboard.

All parsing, deduplication, analytics, encryption, and AI queries run locally in your browser. Your financial statements never leave your device.

## Features

- **Multi-format Local Parsing (Web Workers):** Supports PDF, CSV, Excel (`.xlsx`/`.xls`), Google Takeout HTML/JSON, and pasted clipboard text from PhonePe, Google Pay, Paytm, and Indian banks. Includes an interactive column mapper for custom spreadsheets.
- **True Spend Engine:** Deduplicates overlapping multi-file exports using the 12-digit UPI Reference / UTR ID, detects and excludes self-transfers, tracks sub-₹100 micro-spends, and audits recurring AutoPay mandates.
- **Privacy & Security First:**
  - **AES-GCM Local Vault:** Optional passphrase-encrypted persistence via Web Crypto API.
  - **PII Scrubber:** Hashes UTRs and scrubs sensitive identifiers locally.
  - **Privacy Safe Mode:** One-click toggles to hide exact ₹ amounts and mask personal names for safe social sharing.
  - **Strict CSP & Offline PWA:** Works offline and supports Android Web Share Target to share PDFs directly into the app.
- **15 Shareable Story Cards & Export:** Fixed `360×640` cards exported at `3×` (`1080×1920` PNG) via `html-to-image` with local `@fontsource` fonts, plus one-click ZIP bundling.
- **Interactive Analytics Dashboard:** Filter by year, inspect category breakdowns, top merchants, and monthly trends with Recharts.
- **On-Device Insights Chatbot:** Instant deterministic query engine plus optional in-browser **SmolVLM-500M** inference via WebGPU/WASM (`@huggingface/transformers`).
- **Demo Mode:** Explore the full story deck and dashboard immediately with sample transactions before importing your own statements.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, Base UI, Sonner, Lucide Icons
- **Parsing:** `pdfjs-dist`, `papaparse`, `xlsx` (executed in a dedicated ES module Web Worker)
- **Charts & Export:** `recharts`, `react-virtuoso`, `html-to-image`, `jszip`, `@number-flow/react`
- **Local AI:** `@huggingface/transformers` (SmolVLM-500M-Instruct, runtime WASM loaded from jsDelivr CDN)
- **Fonts:** Local `@fontsource` bundles (`Bricolage Grotesque`, `Commissioner`, `Fragment Mono`)
- **Testing:** Vitest

## Local Development

```bash
npm install
npm run dev
```

Run tests and build for production:

```bash
npm test -- --run
npm run build
npm run preview
```

### Optional Environment Variable

To enable optional client-side Gmail statement fetching, configure a Google OAuth Web Client ID:

```bash
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

Users can also supply their own client ID directly in the UI; it is stored only in `localStorage`.

## Deployment (Cloudflare Pages)

This repository is pre-configured for **Cloudflare Pages** with:
- `public/_headers` (security headers & asset caching rules; `Referrer-Policy: strict-origin-when-cross-origin` preserves optional Google Sign-In)
- `.node-version` pinned to `20`
- A Vite build plugin (`excludeOversizedOrtWasm`) that excludes the >25 MiB `onnxruntime-web` WASM binary from `dist/` so deployments stay under Cloudflare Pages' 25 MiB per-file limit (`@huggingface/transformers` fetches it from jsDelivr CDN on demand when SmolVLM is enabled)

**Cloudflare Pages Build Settings:**
- **Framework preset:** Vite
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** `20` (automatically picked up from `.node-version`)

## License

[MIT](./LICENSE) © 2026 Thesilentprogramer

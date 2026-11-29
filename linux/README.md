# Bulwark Mail — Linux Native Prototype (GTK 4 + Libadwaita via GTKX)

A native Linux desktop prototype for Bulwark Mail built with **GTK 4** and **Libadwaita** via [`@gtkx/react`](https://gtkx.dev) — **zero Electron, zero Chromium, zero WebView**.

## Architecture

- **Native GTK 4 / Libadwaita UI (`src/components/`, `src/app.tsx`)**:
  - Three-pane desktop layout (`AdwOverlaySplitView` + `GtkPaned`) with mailbox sidebar, message list with live search, and native message reader.
  - HTML emails are rendered natively via a safe HTML → Pango markup converter (`src/mail/render-body.ts`) inside a selectable `GtkLabel` with clickable links (plus a one-click Plain Text toggle) — no embedded browser/WebView.
  - Native Compose / Reply window using `AdwEntryRow` and `GtkTextView`.
- **Shared Bulwark JMAP Core (`src/mail/bulwark-core.ts` → `../src/api/`)**:
  - Imports Bulwark's actual `jmap-client.ts`, `email.ts`, `identity.ts`, and `types.ts` directly from the parent React Native repo.
  - Thin Linux shims (`src/shims/`) map the minimal mobile surfaces (`expo-secure-store` → `secret-tool` / `0600` XDG file, `AsyncStorage` → XDG JSON file, `expo-crypto` → `node:crypto`, `react-native-sse` → Node `fetch` SSE, `Linking` → `xdg-open`).

## Requirements

- Linux with GTK 4 (≥ 4.20) and Libadwaita (≥ 1.8)
- Node.js ≥ 24

## Run

```bash
cd linux
npm install

# Development mode with Fast Refresh (Sign-In screen + "Explore with Demo Mailbox" button)
npm run dev

# Or build and launch the production bundle
npm run build
npm start

# Launch straight into Demo Mode (sample messages, no server required)
npm run start:demo
```

## Verify & Test

```bash
cd linux
npm run typecheck      # GTKX GIR codegen + TypeScript check
npm run test:unit      # Pure Node unit tests (HTML -> Pango renderer, parsing)
npm test               # Full GTKX headless Wayland widget tests (requires sway or weston)
```

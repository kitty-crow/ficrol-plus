# Project conventions

- All maintained executable source and tests are strict TypeScript: .ts, .tsx, .mts and .cts. Never commit generated .js, .mjs or .cjs or edit built output.
- Keep feature logic in the shared runtime. Browser and embedded WebKit builds must consume it; do not copy feature implementations into platform adapters or native applications.
- Use the static React helpers for injected markup. Do not mount a React application or interpolate untrusted content as HTML.
- Keep the extension browser-independent and limited to FicRol's origin. No advertising filters, ad blocking or anti-adblock circumvention.
- Use the pinned Code Guards submodule and the cached inference wrapper (`npm run guards`). Keep persistent window/model caches enabled and out of Git; do not silence guard findings to obtain a pass.
- Run `npm run build`, `npm test`, `npm run test:browser` and the strict Code Guards scan when available. Describe any unavailable checks accurately.

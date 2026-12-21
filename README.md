# FicRol Plus!

<img src="assets/ficrol-plus.svg" alt="FicRol Plus logo" width="128" height="128">

An unofficial, browser-independent nickname and chat personalisation extension for [FicRol](https://ficrol.com/). The same strict TypeScript and TSX source produces a WebExtension and a script for embedding in an application with WebKit. It operates only on first-party FicRol pages and leaves advertisements and authentication alone, and uses the site's native upload workflow only at the user's request.

## Build and install

Node 22.18+ and npm are required. Bun can also run the package scripts on a system with Node installed.

```sh
git clone --recurse-submodules https://github.com/kitty-crow/ficrol-plus.git
cd ficrol-plus
npm ci
npm run build
```

- `dist/extension/` is the portable unpacked Manifest V3 extension. Load this directory in a compatible browser's developer extension manager (Firefox accepts its manifest as a temporary add-on). Safari requires its normal WebExtension application packaging and signing; the same extension assets are the input to that process.
- `dist/webkit/ficrol-plus.js` is a self-contained, document-end script for WKWebView. It does not depend on WebExtension APIs. See [embedding](docs/embedding.md).
- The original SVG is the shared logo. The build automatically generates standard PNG icon sizes for browsers that cannot use SVG manifest icons. Compiled JavaScript is generated, not committed. All maintained code, tools and tests use TypeScript (.ts, .tsx, .mts).

## Functionality

- Independent history and composer layout, including keyboard resizing, incoming and outgoing message following and preserving position when loading older history.
- Collapsible conversation details and adjustable auto-scroll and encryption-notice visibility. Hiding the notice affects presentation only.
- Site-themed information menu that automatically relocates footers in compact browser layouts and retains the original footer on desktop. Native applications can still control footer relocation through their own preferences.
- Login-field autocomplete hints use the browser's own password manager. No credentials are read or stored by the extension.
- Fox markup styles character nicknames and chat messages, with a responsive graphical editor, colour palettes, custom text and background gradients, fonts, size, highlights and compact FXN syntax for character names and safe FXP, FXN or HTML/XML syntax in chat. The editor follows the site's active theme and provides modal-scoped undo and redo.
- Inline scene attachments use the active character's private FicRolPlus album and a versioned direct FicRol CDN link. Choose an image and upload; the wizard uses a native Solo yo publication, verifies album privacy and profile hiding, and checks that the new image is anonymously accessible before inserting the link. Anyone with that link can see the image. See [FXP](docs/fxp.md) for syntax and the live-verification boundary.
- Browser preferences are local to the FicRol origin; the native adapter delegates preferences to the embedding app.

## Verification

```sh
npm run build
npm run test:package
npm test
npx playwright install chromium
npm run test:browser
```

The browser tests use a synthetic, intercepted site fixture, not user accounts or the live service. Set `CHROMIUM_EXECUTABLE` to an existing Chromium binary if needed. Other engines and a physical iOS WebView require separate acceptance testing.

Code Guards is a pinned Git submodule. Its native CPU mode persists completed context-window scores and model weights in `.cache/code-guards/` for reuse across scans. See [verification](docs/verification.md) for the setup, cache and commands.

[Module documentation](docs/index.md) · [Swift embedding](docs/embedding.md) · [Fox markup and album attachments](docs/fxp.md)

FicRol Plus! is independent of FicRol and is not an official product. It does not circumvent paid features. Publication, starter and roleplay-comment text formatting is disabled, including manually entered FXP tags; the underlying implementation is retained in source. Please do not request features that bypass FicRol subscriptions. See the [official FicRol plans](https://ficrol.com/packages).

## Project website and privacy

[Website](https://kitty-crow.github.io/ficrol-plus/) · [FAQ](https://kitty-crow.github.io/ficrol-plus/faq/) · [Política de privacidad (español)](https://kitty-crow.github.io/ficrol-plus/privacy/)

The Pages site is built independently from the extension using the pinned `vendor/pages` submodule. Install Bun 1.3.14 or later, initialise `vendor/pages`, and run `npm ci`, `npm run site:check` and `npm run site:build`. `npm run site:dev` serves the generated `site/` directory. The displayed version is read from the package metadata copied on build. The Pages workflow deploys only the site artefact; no generated JavaScript is committed. The `vendor` and build output directories are excluded from the extension's Code Guards project.

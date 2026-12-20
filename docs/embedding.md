# Embedding the runtime

The Swift app can pin this repository as a submodule and consume its built WebKit script. Resolve the project's locked dependencies with `npm ci`, run `npm run build` and copy `dist/webkit/ficrol-plus.js` plus its generated legal notice into the iOS app's resources as a build step. Add the bundled script as a main-frame-only WKUserScript at document end. Remove the corresponding duplicated chat, footer and autocomplete injections only when replacing them with this bundle; leave native permissions, app lifecycle, account-session and notification logic in Swift.

The bundle uses the same legacy bridge contract as FicRol Swift:

| Direction | Contract |
|---|---|
| WebKit → Swift | `webkit.messageHandlers.ficrolNativeSettings.postMessage('chatAutoScroll')` requests authoritative preferences on each document. |
| WebKit → Swift | `webkit.messageHandlers.ficrolNativeSettings.postMessage('open')` requests the native settings controller from a trusted user click. |
| Swift → WebKit | `window.ficrolChatScroll.setAutoScroll(boolean)` sets message-follow policy. |
| Swift → WebKit | `window.ficrolChatScroll.setShowEncryptionNotice(boolean)` changes notice visibility. |
| Swift → WebKit | `window.ficrolPlus.setPreferences({ autoScroll, showEncryptionNotice, compactFooter })` applies a partial preference update. |

Only the WebKit build exposes these entry points to the host. The extension build uses origin-local non-sensitive display preferences instead. The host must retain its main-frame and security-origin checks before responding to bridge messages, and should make the built bundle available only on FicRol pages. Normal JavaScript calls do not require a separate native bridge to render the enhancements.

The WebKit build includes the exact same shared feature code as the extension but a different preference adapter. There is no dependency on the browser-specific `chrome` or `browser` namespace.

# Photo preview

`PhotoPreview` handles ordinary clicks on resolved FXP image anchors, including keyboard activation, and displays the allowlisted CDN image in a viewport-aware native dialog. It leaves unresolved legacy links and modified clicks unchanged. The preview has separate original and download links and does not use an additional server. Browser download behaviour depends on the CDN response headers and browser policy.

The constructor installs the scoped stylesheet and delegated click listener. `dispose` removes the listener, stylesheet and any open preview, releasing shared theme and viewport observers. Escape, the close button and a backdrop click dismiss the dialog and restore focus to the image anchor.

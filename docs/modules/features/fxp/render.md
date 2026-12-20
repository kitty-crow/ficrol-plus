# FXP rendering

`render.tsx` scopes image processing to content and author-name elements and interprets explicit safe formatting in other ordinary display text, observes new site content and interprets valid references. Static React helpers construct escaped DOM nodes rather than interpreting HTML from users. Images are resolved lazily with the canonical clickable fallback preserved. Names cannot embed media.

## Public API

`nodeView` converts a parsed node into a JSX element; `FxpRenderer` manages rendering and dynamic content observation.

Background gradients paint the background of the marked text without changing its foreground colour. The safe CSS value comes from the protocol validator.

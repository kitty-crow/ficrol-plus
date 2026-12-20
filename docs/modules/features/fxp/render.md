# FXP rendering

`render.tsx` scopes image processing to recognised chat, post and comment content and interprets safe formatting only in chat and nickname elements, observes new site content and interprets valid references. Static React helpers construct escaped DOM nodes rather than interpreting HTML from users. Images are resolved lazily with the canonical clickable fallback preserved. Names cannot embed media.

## Public API

`nodeView` converts a parsed node into a JSX element; `FxpRenderer` manages rendering and dynamic content observation.

Background gradients paint the background of the marked text without changing its foreground colour. The safe CSS value comes from the protocol validator.

Publication and arbitrary display-text formatting remain dormant behind the shared publication policy. Manually entered or previously stored formatting tags outside approved contexts are left visible as text; image references still render independently.

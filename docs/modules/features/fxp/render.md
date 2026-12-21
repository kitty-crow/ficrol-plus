# FXP rendering

`render.tsx` scopes image processing to recognised chat, post and comment content and interprets safe formatting only in chat and nickname elements, observes new site content and interprets valid references. Static React helpers construct escaped DOM nodes rather than interpreting HTML from users. Legacy images are resolved lazily with the canonical clickable fallback preserved. Resolved legacy and direct images open the shared photo preview dialog on ordinary click. Names cannot embed media.

## Public API

`nodeView` converts a parsed node into a JSX element; `FxpRenderer` manages rendering, dynamic content observation and the lifecycle of the shared photo preview.

Background gradients paint the background of the marked text without changing its foreground colour. The safe CSS value comes from the protocol validator.

Publication and arbitrary display-text formatting remain dormant behind the shared publication policy. Manually entered or previously stored formatting tags outside approved contexts are left visible as text; image references still render independently.

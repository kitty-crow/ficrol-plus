# FXP rendering

`render.tsx` scopes image processing to content and author-name elements and interprets explicit safe formatting in other ordinary display text, observes new site content and interprets valid references. Static React helpers construct escaped DOM nodes rather than interpreting HTML from users. Images are resolved lazily with the canonical clickable fallback preserved. Names cannot embed media.

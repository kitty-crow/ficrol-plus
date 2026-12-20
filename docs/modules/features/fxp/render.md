# FXP rendering

`render.tsx` scopes processing to content and author-name elements, observes new site content and interprets valid references. Static React helpers construct escaped DOM nodes rather than interpreting HTML from users. Images are resolved lazily with the canonical clickable fallback preserved. Names cannot embed media.

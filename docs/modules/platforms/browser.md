# Browser adapter

browserPlatform(version) supplies Platform using localStorage for origin-scoped display preferences. It observes storage changes across tabs and notifies local subscribers after saving. Footer relocation in the browser is responsive: mobile layouts compact the footer and desktop layouts retain it, regardless of any previously saved compact-footer preference. Storage errors leave in-memory display preferences active. No vendor browser namespace is required.

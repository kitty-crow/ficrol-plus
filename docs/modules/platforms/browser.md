# Browser adapter

browserPlatform(version) supplies Platform using localStorage for origin-scoped display preferences. It observes storage changes across tabs and notifies local subscribers after saving. Absent saved preferences, mobile layouts compact the footer and desktop layouts retain it. Storage errors leave in-memory display preferences active. No vendor browser namespace is required.

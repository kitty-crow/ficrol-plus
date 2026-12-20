# Public photo resolution

`photos.ts` resolves a photo ID using the first-party image page without cookies. It validates the returned lightbox ID and known FicRol CDN path and permits only raster formats. Requests are bounded, deduplicated and queued, with a timeout. No arbitrary URLs are fetched from markup.

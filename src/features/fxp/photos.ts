import { SITE_ORIGIN } from '../../core/site.ts';
import { photoId, safePhotoURL } from './protocol.ts';
export { safePhotoURL } from './protocol.ts';

const MAX_PAGE = 4_000_000;
const LIMIT = 80;

/** Extract only the requested image's lightbox URL from an inert first-party page. */
export function extractPhoto(html: string, id: string): string | null {
    if (html.length > MAX_PAGE || photoId(id) !== id) return null;
    const template = document.createElement('template');
    template.innerHTML = html;
    const anchor = Array.from(template.content.querySelectorAll<HTMLAnchorElement>('a.js_lightbox[data-id][data-image][href]'))
        .find(link => link.getAttribute('data-id') === id && photoId(link.getAttribute('href') ?? '') === id) ?? null;
    return anchor ? safePhotoURL(anchor.getAttribute('data-image') ?? '') : null;
}

async function resolvePublicPhoto(id: string): Promise<string | null> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
        const response = await fetch(SITE_ORIGIN + '/image/' + id, {
            credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal
        });
        if (!response.ok || !(response.headers.get('content-type') ?? '').includes('text/html')) return null;
        const length = Number(response.headers.get('content-length') ?? '0');
        if (length > MAX_PAGE) return null;
        return extractPhoto(await response.text(), id);
    } catch {
        console.info('FicRol Plus could not resolve public photo', id);
        return null;
    } finally {
        window.clearTimeout(timeout);
    }
}

interface Job {
    id: string;
    finish: (value: string | null) => void;
}

/** Bounded, per-document cache; only public requests and no credential forwarding. */
export class PhotoResolver {
    private readonly cache = new Map<string, Promise<string | null>>();
    private readonly queue: Job[] = [];
    private running = 0;

    resolve(id: string): Promise<string | null> {
        if (photoId(id) !== id) return Promise.resolve(null);
        const cached = this.cache.get(id) ?? null;
        if (cached) return cached;
        if (this.cache.size >= LIMIT) return Promise.resolve(null);
        const pending = new Promise<string | null>(finish => {
            this.queue.push({ id, finish });
        });
        this.cache.set(id, pending);
        this.drain();
        return pending;
    }

    private drain(): void {
        while (this.running < 3) {
            const job = this.queue.shift() ?? null;
            if (!job) return;
            this.running += 1;
            this.run(job).catch(() => job.finish(null));
        }
    }

    private async run(job: Job): Promise<void> {
        try {
            job.finish(await resolvePublicPhoto(job.id));
        } finally {
            this.running -= 1;
            this.drain();
        }
    }
}

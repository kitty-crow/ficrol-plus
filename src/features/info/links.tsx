import { decodeJSON, jsonArray, jsonField } from '../../core/json.ts';
import { render2Frag } from '../../core/reactHelpers.tsx';
import { SITE_ORIGIN } from '../../core/site.ts';

export const FOOTER_SELECTOR = '.row.footer, .mini-footer';
const CACHE_KEY = 'ficrol.plus.public-footer.v1';
const PUBLIC_PATHS = new Set(['/about', '/terms', '/privacy', '/guidelines', '/faq', '/help',
    '/legal', '/staff', '/contacts', '/directory', '/reviews']);

interface PublicLink {
    href: string;
    label: string;
}

interface PublicFooter {
    copyright: string;
    links: PublicLink[];
}

interface Relocation {
    node: HTMLElement;
    marker: Comment;
    originalDisplay: string;
    displayPriority: string;
}

function publicURL(href: string): string | null {
    if (!URL.canParse(href, SITE_ORIGIN)) return null;
    {
        const url = new URL(href, SITE_ORIGIN);
        if (url.username || url.password || url.search || url.hash) return null;
        if (url.origin === SITE_ORIGIN && PUBLIC_PATHS.has(url.pathname)) return url.href;
        if (url.origin === 'https://status.ficrol.com' && url.pathname === '/') return url.href;
        return null;
    }
}

function collect(nodes: readonly HTMLElement[]): PublicFooter {
    const links = new Map<string, string>();
    let copyright = '';
    for (const footer of nodes) {
        for (const anchor of footer.querySelectorAll<HTMLAnchorElement>('.links a[href]')) {
            const href = publicURL(anchor.href);
            const label = anchor.textContent.trim();
            if (href && label) links.set(href, label);
        }
        const notice = footer.querySelector('.copyrights, .mr5');
        copyright ||= notice ? notice.textContent.trim() : '';
    }
    return { copyright, links: Array.from(links, ([href, label]) => ({ href, label })) };
}

function readCache(): PublicFooter {
    const empty: PublicFooter = { copyright: '', links: [] };
    try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        const value = raw === null ? null : decodeJSON(raw);
        const links: PublicLink[] = [];
        for (const item of jsonArray(jsonField(value, 'links'))) {
            const address = jsonField(item, 'href');
            const label = jsonField(item, 'label');
            if (typeof address !== 'string' || typeof label !== 'string') continue;
            const href = publicURL(address);
            if (href) links.push({ href, label });
        }
        const copyright = jsonField(value, 'copyright');
        return { copyright: typeof copyright === 'string' ? copyright : '', links };
    } catch {
        console.warn('FicRol Plus could not read public links');
        return empty;
    }
}

export class FooterLinks {
    private moves: Relocation[] = [];
    private cached = readCache();

    constructor(private readonly area: HTMLElement) {}

    reconcile(compact: boolean): boolean {
        let changed = false;
        // A replaced page section must not resurrect stale footer DOM.
        this.moves = this.moves.filter(move => {
            if (move.marker.isConnected) return true;
            move.node.remove();
            changed = true;
            return false;
        });
        if (!compact && this.moves.length > 0) {
            this.restore();
            changed = true;
        }
        const candidates = Array.from(document.querySelectorAll<HTMLElement>(FOOTER_SELECTOR))
            .filter(node => !this.area.contains(node) && node.querySelector('.links a[href]'));
        if (candidates.length === 0) return changed;
        const updated = collect(candidates);
        if (updated.links.length > 0) {
            this.cached = updated;
            try {
                sessionStorage.setItem(CACHE_KEY, JSON.stringify(updated));
            } catch {
                console.warn('FicRol Plus could not cache public links');
            }
        }
        if (!compact) return changed;
        const cached = this.area.querySelector('.ficrol-info-cache');
        if (cached) cached.remove();
        const seen = new Set(Array.from(this.area.querySelectorAll<HTMLAnchorElement>('.links a[href]'), anchor => anchor.href));
        for (const candidate of candidates) {
            const parent = candidate.parentElement;
            const node = parent && candidate.matches('.row.footer') && parent.matches('.container') &&
                parent.children.length === 1 ? parent : candidate;
            const marker = document.createComment('FicRol Plus footer');
            node.before(marker);
            this.moves.push({
                node, marker, originalDisplay: node.style.getPropertyValue('display'),
                displayPriority: node.style.getPropertyPriority('display')
            });
            const urls = Array.from(candidate.querySelectorAll<HTMLAnchorElement>('.links a[href]'), anchor => anchor.href);
            if (urls.every(url => seen.has(url))) node.style.setProperty('display', 'none', 'important');
            urls.forEach(url => seen.add(url));
            this.area.appendChild(node);
            changed = true;
        }
        return changed;
    }

    showCached(): void {
        if (this.moves.length > 0 || this.area.querySelector('.ficrol-info-cache')) return;
        const { copyright, links } = this.cached;
        this.area.append(render2Frag(
            <div className="ficrol-info-cache">
                {copyright && <div>{copyright}</div>}
                <div className="links">
                    {links.length > 0 ? links.map(link => <a key={link.href} href={link.href}>{link.label}</a>) :
                        <a href={SITE_ORIGIN}>Información en la página de inicio</a>}
                </div>
            </div>
        ));
    }

    restore(): void {
        for (const move of this.moves) {
            if (move.originalDisplay) move.node.style.setProperty('display', move.originalDisplay, move.displayPriority);
            else move.node.style.removeProperty('display');
            if (move.marker.isConnected) move.marker.replaceWith(move.node);
            else move.node.remove();
        }
        this.moves = [];
    }
}

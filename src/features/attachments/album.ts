import { SITE_ORIGIN } from '../../core/site.ts';
import { ALBUM_NAME, CDN_ORIGIN, photoId, safePhotoURL } from '../fxp/protocol.ts';

export interface AlbumLocation {
    character: string;
    id: string;
    url: string;
}

export function characterName(value: string): string | null {
    const raw = value.trim();
    if (/^[A-Za-z0-9_.-]{1,80}$/.test(raw) && raw !== '.' && raw !== '..') return raw;
    if (!URL.canParse(raw, SITE_ORIGIN)) return null;
    {
        const url = new URL(raw, SITE_ORIGIN);
        if (url.origin !== SITE_ORIGIN || url.username || url.password || url.search || url.hash) return null;
        const match = /^\/character\/([A-Za-z0-9_.-]{1,80})(?:\/(?:images|albums))?\/?$/.exec(url.pathname);
        return match ? match[1] ?? null : null;
    }
}

/** Identify only the signed-in profile link within the avatar's own dropdown. */
export function activeCharacter(doc: Document): string | null {
    const names = new Set<string>();
    for (const avatar of doc.querySelectorAll('.main-header .navbar-wrapper li.dropdown > a.user-menu')) {
        const menu = avatar.parentElement ? avatar.parentElement.querySelector(':scope > .dropdown-menu') : null;
        if (!menu) continue;
        for (const link of menu.querySelectorAll<HTMLAnchorElement>('a.dropdown-item[href]')) {
            if (!/^(ver perfil|view profile)$/i.test(link.textContent.trim())) continue;
            const name = characterName(link.href);
            if (name) names.add(name);
        }
    }
    return names.size === 1 ? Array.from(names)[0] ?? null : null;
}

const PRIVATE = /^(?:compartido con:\s*|shared with:\s*)(?:s[oó]lo yo|only me)$/i;
export function privateAlbum(doc: Document): boolean {
    if (!albumLocation(doc.URL)) return false;
    const labels = Array.from(doc.querySelectorAll('i[title],i[data-original-title],i[aria-label]'))
        .map(element => element.getAttribute('data-original-title') || element.getAttribute('title') || element.getAttribute('aria-label') || '')
        .filter(value => /^(compartido con:|shared with:)/i.test(value.trim()));
    return labels.length === 1 && PRIVATE.test((labels[0] ?? '').trim());
}
export function uploadedPhotoURL(doc: Document, id: string): string | null {
    const links = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a.js_lightbox[data-id][data-image][href]'))
        .filter(link => link.getAttribute('data-id') === id && photoId(link.href) === id);
    const urls = new Set(links.map(link => safePhotoURL(link.getAttribute('data-image') ?? '')).filter(url => url !== null));
    return urls.size === 1 ? Array.from(urls)[0] ?? null : null;
}

export function albumListURL(character: string): string {
    if (characterName(character) !== character) throw new Error('Invalid character name');
    return SITE_ORIGIN + '/character/' + character + '/albums';
}

export function albumLocation(raw: string): AlbumLocation | null {
    if (!URL.canParse(raw, SITE_ORIGIN)) return null;
    {
        const url = new URL(raw, SITE_ORIGIN);
        if (url.origin !== SITE_ORIGIN || url.username || url.password || url.search || url.hash) return null;
        const match = /^\/(?:character\/)?([A-Za-z0-9_.-]{1,80})\/album\/([1-9][0-9]{0,14})\/?$/.exec(url.pathname);
        if (!match) return null;
        const character = match[1] ?? null;
        const id = match[2] ?? null;
        if (!character || !id) return null;
        return { character, id, url: url.href };
    }
}

export function sameCharacter(a: string, b: string): boolean {
    return a.toLowerCase() === b.toLowerCase();
}

export function albumLink(doc: Document, character: string): AlbumLocation | null {
    const matches = new Map<string, AlbumLocation>();
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
        const name = (link.textContent.trim() || link.getAttribute('title') || '').trim();
        if (name !== ALBUM_NAME) continue;
        const album = albumLocation(link.href);
        if (album && sameCharacter(album.character, character)) matches.set(album.id, album);
    }
    return matches.size === 1 ? Array.from(matches.values())[0] ?? null : null;
}

export function ambiguousAlbum(doc: Document, character: string): boolean {
    const ids = new Set<string>();
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
        const album = albumLocation(link.href);
        if (album && sameCharacter(album.character,character) && (link.textContent.trim() === ALBUM_NAME || link.title === ALBUM_NAME)) ids.add(album.id);
    }
    return ids.size > 1;
}

export function photoIds(doc: Document): Set<string> {
    const ids = new Set<string>();
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a.js_lightbox[data-id][href]')) {
        const id = photoId(link.href);
        if (id && link.getAttribute('data-id') === id) ids.add(id);
    }
    return ids;
}

export function isRasterFile(file: File): boolean {
    return file.size > 0 && /^(image\/png|image\/jpeg|image\/gif|image\/webp|image\/avif)$/i.test(file.type);
}

export interface NativePublisher {
    root: HTMLElement;
    albumTab: HTMLElement;
    albumSelect: HTMLSelectElement;
    albumTitle: HTMLInputElement;
    privacy: HTMLElement;
    photoTab: HTMLElement;
    fileInput: HTMLInputElement;
    publish: HTMLButtonElement;
    text: HTMLTextAreaElement;
}

/** A single, blank home publisher with the exact captured controls. */
export function nativePublisher(doc: Document): NativePublisher | null {
    const candidates: NativePublisher[] = [];
    for (const root of doc.querySelectorAll<HTMLElement>('.publisher')) {
        const albumTab = root.querySelector<HTMLElement>('.js_publisher-tab[data-tab=album][aria-label="Crear/Elegir álbum"]');
        const albumSelect = root.querySelector<HTMLSelectElement>('select.js_publisher-album-select');
        const albumTitle = root.querySelector<HTMLInputElement>('input.js_publisher-album-title');
        const privacy = root.querySelector<HTMLElement>('.js_publisher-privacy');
        const photoTab = root.querySelector<HTMLElement>('.js_publisher-tab[data-tab=photos][aria-label="Subir escenas de rol"]');
        const fileInput = photoTab ? photoTab.querySelector<HTMLInputElement>('input[type=file][name="file[]"]') : null;
        const publish = root.querySelector<HTMLButtonElement>('button.js_publisher-btn.js_publisher[aria-label="Publicar"]');
        const text = root.querySelector<HTMLTextAreaElement>('.publisher-message textarea');
        if (!albumTab || !albumSelect || !albumTitle || !privacy || !photoTab || !fileInput || !publish || !text ||
            root.getClientRects().length === 0 || fileInput.disabled || !fileInput.accept.includes('image/')) continue;
        candidates.push({root,albumTab,albumSelect,albumTitle,privacy,photoTab,fileInput,publish,text});
    }
    return candidates.length === 1 ? candidates[0] ?? null : null;
}

export function ownerOnly(publisher: NativePublisher): boolean {
    return publisher.privacy.getAttribute('data-value') === 'me';
}

export function selectOwnerOnly(publisher: NativePublisher): boolean {
    if (ownerOnly(publisher)) return true;
    const option = publisher.privacy.querySelector<HTMLElement>('button[data-value=me][data-title]');
    if (!option || !/^post:\s*s[oó]lo yo$/i.test(option.getAttribute('data-title') ?? '') || !/^s[oó]lo yo$/i.test(option.textContent.trim())) return false;
    option.click();
    return ownerOnly(publisher);
}

export function targetAlbum(publisher: NativePublisher, id: string | null): boolean {
    const desired = id ?? 'new';
    if (!id && Array.from(publisher.albumSelect.options).some(option => option.textContent.trim() === ALBUM_NAME)) return false;
    const choices = Array.from(publisher.albumSelect.options).filter(option => option.value === desired && !option.disabled);
    const choice = choices.length === 1 ? choices[0] ?? null : null;
    if (!choice || (id && choice.textContent.trim() !== ALBUM_NAME)) return false;
    if (publisher.albumSelect.getClientRects().length === 0) publisher.albumTab.click();
    publisher.albumSelect.value = desired;
    publisher.albumSelect.dispatchEvent(new Event('change', { bubbles:true }));
    if (publisher.albumSelect.value !== desired) return false;
    if (id) return true;
    if (publisher.albumTitle.disabled || publisher.albumTitle.getClientRects().length === 0) return false;
    publisher.albumTitle.value = ALBUM_NAME;
    publisher.albumTitle.dispatchEvent(new Event('input', { bubbles:true }));
    publisher.albumTitle.dispatchEvent(new Event('change', { bubbles:true }));
    return true;
}

export function albumSelected(publisher: NativePublisher, id: string | null): boolean {
    return publisher.albumSelect.value === (id ?? 'new') && (id !== null || publisher.albumTitle.value === ALBUM_NAME);
}

export function attachmentItems(publisher: NativePublisher): Element[] {
    return Array.from(publisher.root.querySelectorAll('.publisher-attachments li.item.deletable[data-src]'));
}

/** A single native uploaded preview, using the site's own returned resource path. */
export function nativePreview(publisher: NativePublisher): string | null {
    if (publisher.root.querySelector('.publisher-attachments .loading,.publisher-attachments .progress')) return null;
    const items = attachmentItems(publisher);
    const item = items.length === 1 ? items[0] ?? null : null;
    if (!item) return null;
    const path = item.getAttribute('data-src') ?? '';
    const direct = safePhotoURL(path);
    if (direct) return direct;
    if (!/^(?:uploads\/)?photos\/[A-Za-z0-9/_-]+\.(?:png|jpe?g|gif|webp|avif)$/i.test(path)) return null;
    return safePhotoURL(CDN_ORIGIN + '/uploads/' + path.replace(/^uploads\//,''));
}

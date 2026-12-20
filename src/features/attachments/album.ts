import { SITE_ORIGIN } from '../../core/site.ts';
import { ALBUM_NAME, photoId } from '../fxp/protocol.ts';

export interface AlbumLocation {
    character: string;
    id: string;
    url: string;
}

export function characterName(value: string): string | null {
    const raw = value.trim();
    if (/^[A-Za-z0-9_.-]{1,80}$/.test(raw) && raw !== '.' && raw !== '..') return raw;
    try {
        const url = new URL(raw, SITE_ORIGIN);
        if (url.origin !== SITE_ORIGIN || url.username || url.password || url.search || url.hash) return null;
        const match = /^\/character\/([A-Za-z0-9_.-]{1,80})(?:\/images)?\/?$/.exec(url.pathname);
        return match?.[1] ?? null;
    } catch (error) {
        if (error instanceof TypeError) return null;
        throw error;
    }
}

export function albumListURL(character: string): string {
    if (characterName(character) !== character) throw new Error('Invalid character name');
    return SITE_ORIGIN + '/character/' + character + '/images';
}

export function albumLocation(raw: string): AlbumLocation | null {
    try {
        const url = new URL(raw, SITE_ORIGIN);
        if (url.origin !== SITE_ORIGIN || url.username || url.password || url.search || url.hash) return null;
        const match = /^\/(?:character\/)?([A-Za-z0-9_.-]{1,80})\/album\/([1-9][0-9]{0,14})\/?$/.exec(url.pathname);
        const character = match?.[1];
        const id = match?.[2];
        if (!character || !id) return null;
        return { character, id, url: SITE_ORIGIN + '/character/' + character + '/album/' + id };
    } catch (error) {
        if (error instanceof TypeError) return null;
        throw error;
    }
}

export function sameCharacter(a: string, b: string): boolean {
    return a.toLowerCase() === b.toLowerCase();
}

export function albumLink(doc: Document, character: string): AlbumLocation | null {
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
        const name = (link.textContent.trim() || link.getAttribute('title') || '').trim();
        if (name !== ALBUM_NAME) continue;
        const album = albumLocation(link.href);
        if (album && sameCharacter(album.character, character)) return album;
    }
    return null;
}

export function photoIds(doc: Document): Set<string> {
    const ids = new Set<string>();
    for (const link of doc.querySelectorAll<HTMLAnchorElement>('a.js_lightbox[data-id][href]')) {
        const id = photoId(link.href);
        if (id && link.dataset.id === id) ids.add(id);
    }
    return ids;
}

/** Never choose the first of several file controls. Only image-specific controls qualify. */
export function albumFileInput(doc: Document): HTMLInputElement | null {
    const inputs = Array.from(doc.querySelectorAll<HTMLInputElement>('input[type="file"]'))
        .filter(input => !input.disabled && !input.closest('[hidden]') &&
            /(?:image\/|\.png|\.jpe?g|\.webp|\.gif)/i.test(input.accept));
    return inputs.length === 1 ? inputs[0] ?? null : null;
}

export function isRasterFile(file: File): boolean {
    return file.size > 0 && /^(image\/png|image\/jpeg|image\/gif|image\/webp|image\/avif)$/i.test(file.type);
}

function label(control: Element): string {
    return (control.getAttribute('aria-label') || control.getAttribute('title') || control.textContent || '')
        .trim().replace(/\s+/g, ' ');
}

/** Runtime discovery, not an assumed FicRol endpoint. */
export function createAlbumControl(doc: Document): HTMLElement | null {
    const candidates = Array.from(doc.querySelectorAll<HTMLElement>('button, a[href], [role="button"]'))
        .filter(control => /^(crear (?:un )?[áa]lbum|nuevo [áa]lbum|create album|new album)$/i.test(label(control)) &&
            !control.closest('[hidden]') && control.getClientRects().length > 0 && control.getAttribute('aria-disabled') !== 'true');
    const control = candidates.length === 1 ? candidates[0] ?? null : null;
    if (!control || control.getAttribute('target')?.startsWith('_')) return null;
    const href = control.getAttribute('href');
    if (!href || href === '#') return control;
    try {
        return new URL(href, SITE_ORIGIN).origin === SITE_ORIGIN ? control : null;
    } catch (error) {
        if (error instanceof TypeError) return null;
        throw error;
    }
}

interface CreationForm {
    title: HTMLInputElement;
    privacy: HTMLSelectElement;
    publicValue: string;
    submit: HTMLElement;
}

/** Match a visible, explicitly named album form and an explicit public privacy option. */
export function findCreationForm(doc: Document): CreationForm | null {
    const candidates: CreationForm[] = [];
    for (const form of doc.forms) {
        if (form.getClientRects().length === 0 || form.closest('[hidden]')) continue;
        const title = form.querySelector<HTMLInputElement>('input[name="title"], input[name="album_title"], input[name="album_name"]');
        const privacy = form.querySelector<HTMLSelectElement>('select[name="privacy"], select[name="album_privacy"]');
        const option = privacy && Array.from(privacy.options).find(item => /^(p[úu]blico|public)$/i.test(item.textContent.trim()));
        const submit = Array.from(form.querySelectorAll<HTMLElement>('button[type="submit"], input[type="submit"]'))
            .find(item => /^(crear(?: [áa]lbum)?|create(?: album)?)$/i.test(label(item) || item.getAttribute('value') || ''));
        if (!title || !privacy || !option || !submit || title.disabled || privacy.disabled || option.disabled ||
            submit.hasAttribute('disabled') || form.target || submit.hasAttribute('formtarget') ||
            submit.hasAttribute('formmethod') || form.method.toLowerCase() !== 'post') continue;
        try {
            if (new URL(submit.getAttribute('formaction') || form.getAttribute('action') || doc.URL, doc.URL).origin !== SITE_ORIGIN) continue;
        } catch (error) {
            if (error instanceof TypeError) continue;
            throw error;
        }
        candidates.push({ title, privacy, publicValue: option.value, submit });
    }
    return candidates.length === 1 ? candidates[0] ?? null : null;
}

export function fillCreationForm(form: CreationForm): void {
    form.title.value = ALBUM_NAME;
    form.privacy.value = form.publicValue;
    form.title.dispatchEvent(new Event('input', { bubbles: true }));
    form.title.dispatchEvent(new Event('change', { bubbles: true }));
    form.privacy.dispatchEvent(new Event('change', { bubbles: true }));
    // The native site's own create handler, validation and CSRF protection remain in control.
    form.submit.click();
}

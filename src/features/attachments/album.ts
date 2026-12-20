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
        .trim().replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').replace(/\s+/g, ' ');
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

const HIDE = /^(ocultar del perfil|hide from profile)$/i;
const SHOW = /^(mostrar (?:en el|en) perfil|mostrar en mi perfil|show (?:on|in) profile)$/i;

function checkboxLabel(input: HTMLInputElement): string {
    return (Array.from(input.labels ?? []).map(item => item.textContent.trim()).join(' ') || input.getAttribute('aria-label') || '')
        .trim().replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '');
}

/** Only an explicitly labelled option in the actual file's native upload form qualifies. */
export function markUploadHidden(input: HTMLInputElement): 'marked' | 'missing' | 'failed' {
    const form = input.form;
    if (!form) return 'missing';
    const options = Array.from(form.querySelectorAll<HTMLInputElement>('input[type=checkbox]'))
        .filter(option => HIDE.test(checkboxLabel(option)));
    if (!options.length) return 'missing';
    const option = options.length === 1 ? options[0] : null;
    if (!option || option.disabled) return 'failed';
    if (!option.checked) option.click();
    return option.checked ? 'marked' : 'failed';
}

export type HideControl = { kind:'hidden' } | { kind:'action' | 'menu'; element: HTMLElement } | { kind:'missing' };
function photoScope(doc: Document, id: string): ParentNode | null {
    const detail = photoId(doc.URL) === id;
    const link = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a.js_lightbox[data-id][href]'))
        .find(item => photoId(item.href) === id && item.dataset.id === id);
    if (!link) return null;
    for (let node = link.parentElement; node && node !== doc.body; node = node.parentElement) {
        const ids = Array.from(node.querySelectorAll<HTMLAnchorElement>('a.js_lightbox[data-id][href]')).map(item => photoId(item.href));
        if (ids.some(value => value !== id)) return null;
        if (node.matches('.card,.post,.photo,.image,.photo-item,.album-photo') || node.querySelector('.dropdown,[role=menu]')) return node;
    }
    return detail && Array.from(photoIds(doc)).every(value => value === id) ? doc : null;
}
function safeAction(element: HTMLElement): boolean {
    if (element.getAttribute('aria-disabled') === 'true' || element.hasAttribute('disabled') ||
        element.getAttribute('target')?.startsWith('_')) return false;
    const href = element.getAttribute('href');
    if (!href || href === '#') return true;
    try { return new URL(href, SITE_ORIGIN).origin === SITE_ORIGIN; }
    catch (error) { if (error instanceof TypeError) return false; throw error; }
}
/** Locate the new photo's exact native action, never a global profile setting. */
export function profileHideControl(doc: Document, id: string): HideControl {
    const scope = photoScope(doc, id);
    if (!scope) return { kind:'missing' };
    const controls = Array.from(scope.querySelectorAll<HTMLElement>('button,a[href],[role=menuitem],.dropdown-item'))
        .filter(item => safeAction(item));
    const matches = (item: HTMLElement, pattern: RegExp): boolean => pattern.test(label(item)) ||
        pattern.test(item.textContent.trim().replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').replace(/\s+/g,' '));
    const show = controls.filter(item => matches(item, SHOW));
    const hide = controls.filter(item => matches(item, HIDE));
    if (show.length === 1 && !hide.length) return { kind:'hidden' };
    const action = hide.length === 1 && !show.length ? hide[0] : null;
    if (!action) return { kind:'missing' };
    if (action.getClientRects().length > 0) return { kind:'action', element:action };
    const menu = action.closest('.dropdown,.btn-group,[role=menu]');
    const toggle = menu?.querySelector<HTMLElement>('.dropdown-toggle,[aria-haspopup=menu],[data-toggle=dropdown],[data-bs-toggle=dropdown]');
    return toggle && safeAction(toggle) && toggle.getClientRects().length > 0 ? { kind:'menu', element:toggle } : { kind:'missing' };
}

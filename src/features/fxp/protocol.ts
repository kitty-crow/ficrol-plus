import { SITE_ORIGIN } from '../../core/site.ts';

export const CDN_ORIGIN = 'https://ficrol.nyc3.cdn.digitaloceanspaces.com';
export const DIRECT_FRAGMENT = '#fxp-img-v2';
export function safePhotoURL(raw: string): string | null {
    if (!URL.canParse(raw, SITE_ORIGIN)) return null;
    {
        const url = new URL(raw, SITE_ORIGIN);
        if (url.origin !== CDN_ORIGIN || url.username || url.password || url.hash ||
            !/^\/uploads\/photos\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|gif|webp|avif)$/i.test(url.pathname) ||
            (url.search !== '' && !/^\?v=[0-9]+$/.test(url.search))) return null;
        return url.href;
    }
}

export function directImageReference(raw: string): string | null {
    const url = safePhotoURL(raw);
    return url ? url + DIRECT_FRAGMENT : null;
}
export function markedDirectImage(raw: string): string | null {
    return raw.endsWith(DIRECT_FRAGMENT) ? safePhotoURL(raw.slice(0,-DIRECT_FRAGMENT.length)) : null;
}
export const IMAGE_FRAGMENT = '#fxp-img-v1';
export const ALBUM_NAME = 'FicRolPlus';
const PHOTO_ID = /^[1-9][0-9]{0,14}$/;
const HEX = /^#[0-9a-f]{6}$/i;
export const FONTS = ['serif', 'sans-serif', 'monospace', 'cursive', 'system-ui', 'arial', 'tahoma', 'verdana', 'georgia', 'times new roman', 'courier new', 'trebuchet ms'] as const;
export const GRADIENT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;
export type Mark = 'b' | 'i' | 'u' | 's' | 'color' | 'gradient' | 'bggradient' | 'font' | 'size' | 'highlight' | 'sup' | 'sub' | 'spoiler';
export type Syntax = 'bb' | 'xml';
export type FxpNode =
    | { kind: 'text'; text: string }
    | { kind: 'image'; id: string }
    | { kind: 'direct-image'; url: string }
    | { kind: 'mark'; mark: Mark; value: string; children: FxpNode[] };
export interface ParsedMarkup { nodes: FxpNode[]; changed: boolean }
interface Frame { mark: Mark; value: string; tag: string; syntax: Syntax; start: number; children: FxpNode[] }
interface Tag { name: string; closing: boolean; syntax: Syntax; value: string; mark: Mark | null }

/** Validate a numeric photo ID or extract one from a first-party image URL. */
export function photoId(value: string): string | null {
    if (PHOTO_ID.test(value)) return value;
    try {
        const url = new URL(value, SITE_ORIGIN);
        if (url.origin !== SITE_ORIGIN || url.username || url.password || url.search ||
            (url.hash && url.hash !== IMAGE_FRAGMENT)) return null;
        const match = /^\/image\/([1-9][0-9]{0,14})\/?$/.exec(url.pathname);
        return match ? match[1] ?? null : null;
    } catch (error) {
        if (error instanceof TypeError) return null;
        if (error instanceof Error) throw error;
        throw new Error('Unexpected image URL error');
    }
}
/** Construct a versioned first-party image reference. */
export function imageReference(id: string): string {
    if (!PHOTO_ID.test(id)) throw new Error('Invalid FicRol photo ID');
    return SITE_ORIGIN + '/image/' + id + IMAGE_FRAGMENT;
}
/** Recognise image references carrying the FXP protocol marker. */
export function markedPhotoId(value: string): string | null {
    return value.endsWith(IMAGE_FRAGMENT) ? photoId(value) : null;
}

function canonical(name: string): string {
    switch (name) {
        case 'colour': return 'color';
        case 'strong': return 'b';
        case 'em': return 'i';
        case 'strike': case 'del': return 's';
        case 'mark': return 'highlight';
        default: return name;
    }
}
/** Convert validated background gradient parameters to a safe CSS declaration value. */
export function backgroundGradient(value: string): string | null {
    const [first = '', second = '', angle = '90', ...extra] = value.split(',');
    if (extra.length || !HEX.test(first) || !HEX.test(second) || !GRADIENT_ANGLES.some(direction => String(direction) === angle)) return null;
    return 'linear-gradient(' + angle + 'deg,' + first + ',' + second + ')';
}

function markValue(name: string, value: string, allowMedia: boolean): Mark | null {
    switch (name) {
        case 'b': case 'i': case 'u': case 's': case 'sup': case 'sub':
            return value === '' ? name : null;
        case 'color': case 'highlight': return HEX.test(value) ? name : null;
        case 'gradient': {
            const colours = value.split(',');
            return colours.length === 2 && colours.every(colour => HEX.test(colour)) ? name : null;
        }
        case 'bggradient': return backgroundGradient(value) !== null ? name : null;
        case 'font': return FONTS.some(font => font === value) ? name : null;
        case 'size': return /^(1[0-9]|2[0-9]|3[0-2])$/.test(value) ? name : null;
        case 'spoiler': return allowMedia && value === '' ? name : null;
        default: return null;
    }
}

function attribute(rest: string): { name: string; value: string } | null {
    const match = /^\s+([a-z]+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')\s*$/i.exec(rest);
    if (!match) return null;
    const name = match[1] ?? '';
    const single = match[3] ?? '';
    const quoted = match[2] ?? single;
    return name ? { name:name.toLowerCase(), value:quoted.trim().toLowerCase() } : null;
}
function inlineStyle(value: string, allowMedia: boolean): { mark: Mark | null; value: string } {
    const match = /^([a-z-]+)\s*:\s*([^;]+);?$/.exec(value);
    const property = match ? match[1] ?? '' : '';
    let val = match ? (match[2] ?? '').trim() : '';
    let kind = '';
    switch (property) {
        case 'color': case 'colour': kind = 'color'; break;
        case 'background-color': kind = 'highlight'; break;
        case 'background': case 'background-image': {
            const gradient = /^linear-gradient\(\s*(\d+)deg\s*,\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i.exec(val);
            if (!gradient) break;
            kind = 'bggradient';
            const angle = gradient[1] ?? '';
            const first = gradient[2] ?? '';
            const second = gradient[3] ?? '';
            val = [first, second, angle].join(',');
            break;
        }
        case 'font-family': kind = 'font'; break;
        case 'font-size': kind = 'size'; val = val.replace(/px$/, ''); break;
        case 'font-weight': if (val === 'bold') { kind = 'b'; val = ''; } break;
        case 'font-style': if (val === 'italic') { kind = 'i'; val = ''; } break;
        case 'text-decoration':
            kind = val === 'underline' ? 'u' : val === 'line-through' ? 's' : '';
            if (kind) val = '';
            break;
    }
    return { mark: markValue(kind, val, allowMedia), value: val };
}
function attributeMark(tagName: string, attributeName: string): string | null {
    if (tagName !== 'font') return attributeName === 'value' ? canonical(tagName) : null;
    switch (attributeName) {
        case 'color': case 'colour': return 'color';
        case 'size': return 'size';
        case 'face': case 'value': return 'font';
        default: return null;
    }
}
function xmlMark(name: string, rest: string, allowMedia: boolean): { mark: Mark | null; value: string } {
    if (!rest.trim()) {
        const value = name === 'mark' ? '#fff176' : '';
        return { mark: markValue(canonical(name), value, allowMedia), value };
    }
    const attr = attribute(rest);
    if (!attr) return { mark: null, value: '' };
    if (name === 'span' && attr.name === 'style') return inlineStyle(attr.value, allowMedia);
    const kind = attributeMark(name, attr.name);
    if (!kind) return { mark:null, value:'' };
    return { mark: markValue(kind, attr.value, allowMedia), value: attr.value };
}
function tag(raw: string, allowMedia: boolean): Tag | null {
    const bb = /^\[(\/?)([a-z]+)(?:=([^\]\r\n]{1,80}))?\]$/i.exec(raw);
    if (bb) {
        const name = canonical((bb[2] ?? '').toLowerCase());
        const value = (bb[3] ?? '').toLowerCase();
        return { name, closing: (bb[1] ?? '') === '/', syntax: 'bb', value, mark: markValue(name, value, allowMedia) };
    }
    const xml = /^<(\/?)([a-z]+)([^<>\r\n]{0,100})>$/i.exec(raw);
    if (!xml) return null;
    const name = (xml[2] ?? '').toLowerCase();
    const closing = (xml[1] ?? '') === '/';
    const rest = xml[3] ?? '';
    // Standard HTML inline tags are interpreted as data, never passed to innerHTML.
    const recognised = ['b','strong','i','em','u','s','strike','del','sup','sub','font','span','color','colour','gradient','bggradient','size','highlight','mark','spoiler'];
    if (!recognised.includes(name)) return null;
    const parsed = xmlMark(name, rest, allowMedia);
    return { name: canonical(name), closing, syntax: 'xml',
        mark: parsed.mark, value: closing ? rest.trim() : parsed.value };
}
function appendText(nodes: FxpNode[], text: string): void {
    if (!text) return;
    const last = nodes.at(-1) ?? null;
    if (last && last.kind === 'text') last.text += text;
    else nodes.push({ kind: 'text', text });
}

/** Only complete, validated pairs become formatting; unmatched markup remains visible. */
export function parseMarkup(text: string, allowMedia: boolean = true, allowFormatting: boolean = true): ParsedMarkup {
    const literal = (): ParsedMarkup => ({ nodes: [{ kind: 'text', text }], changed: false });
    if (text.length > 32_768) return literal();
    const tokens = /\[(?:\/?[a-z]+)(?:=[^\]\r\n]{1,80})?\]|<\/?[a-z]+[^<>\r\n]{0,100}>|\[fp:img:([1-9][0-9]{0,14})\]|https:\/\/ficrol\.com\/image\/([1-9][0-9]{0,14})#fxp-img-v1(?![\w-])|https:\/\/ficrol\.nyc3\.cdn\.digitaloceanspaces\.com\/uploads\/photos\/[a-z0-9/_-]+\.(?:png|jpe?g|gif|webp|avif)(?:\?v=[0-9]+)?#fxp-img-v2(?![\w-])/gi;
    const root: FxpNode[] = [];
    const stack: Frame[] = [];
    const current = (): FxpNode[] => {
        const frame = stack.at(-1) ?? null;
        return frame ? frame.children : root;
    };
    let cursor = 0;
    let count = 0;
    for (const token of text.matchAll(tokens)) {
        if (++count > 256) return literal();
        const raw: string = token[0] ?? '';
        const index = token.index;
        appendText(current(), text.slice(cursor, index));
        cursor = index + raw.length;
        const direct = markedDirectImage(raw);
        if (direct && allowMedia) { current().push({ kind:'direct-image', url:direct }); continue; }
        const linkId = token[2] ?? '';
        const id = token[1] ?? linkId;
        if (id && allowMedia) { current().push({ kind:'image', id }); continue; }
        if (id) { appendText(current(), raw); continue; }
        const t = allowFormatting ? tag(raw, allowMedia) : null;
        const frame = stack.at(-1) ?? null;
        if (t && t.closing && frame && frame.tag === t.name && frame.syntax === t.syntax && !t.value) {
            stack.pop();
            current().push({ kind: 'mark', mark: frame.mark, value: frame.value, children: frame.children });
            continue;
        }
        if (!t || t.closing || !t.mark) { appendText(current(), raw); continue; }
        if (stack.length === 8) return literal();
        stack.push({ mark: t.mark, tag: t.name, syntax: t.syntax, value: t.value, start: index, children: [] });
    }
    const unmatched = stack[0] ?? null;
    if (unmatched) appendText(root, text.slice(unmatched.start));
    else appendText(root, text.slice(cursor));
    return { nodes: root, changed: root.some(node => node.kind !== 'text') };
}

/** Produce validated opening and closing formatting tokens. */
export function wrappers(mark: Mark, value: string, syntax: Syntax): [string, string] {
    if (!markValue(mark, value, true)) throw new Error('Invalid formatting value');
    if (syntax === 'bb') return ['[' + mark + (value ? '=' + value : '') + ']', '[/' + mark + ']'];
    if (mark === 'color') return ['<font color="' + value + '">', '</font>'];
    if (mark === 'font') return ['<font face="' + value + '">', '</font>'];
    if (mark === 'size') return ['<span style="font-size:' + value + 'px">', '</span>'];
    if (mark === 'bggradient') return ['<span style="background-image:' + backgroundGradient(value) + '">', '</span>'];
    if (mark === 'highlight') return ['<span style="background-color:' + value + '">', '</span>'];
    return ['<' + mark + (value ? ' value="' + value + '"' : '') + '>', '</' + mark + '>'];
}

function plain(nodes: FxpNode[]): string {
    return nodes.map(node => {
        if (node.kind === 'text') return node.text;
        if (node.kind === 'image') return imageReference(node.id);
        if (node.kind === 'direct-image') return directImageReference(node.url) ?? node.url;
        return plain(node.children);
    }).join('');
}
/** Remove recognised formatting while preserving text and image references. */
export function removeFormatting(text: string): string {
    return plain(parseMarkup(text).nodes);
}

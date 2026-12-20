import { SITE_ORIGIN } from '../../core/site.ts';

export const IMAGE_FRAGMENT = '#fxp-img-v1';
export const ALBUM_NAME = 'FicRolPlus';
const PHOTO_ID = /^[1-9][0-9]{0,14}$/;
const HEX = /^#[0-9a-f]{6}$/i;

export type Mark = 'b' | 'i' | 'u' | 's' | 'color' | 'gradient' | 'font' | 'spoiler';
export type FxpNode =
    | { kind: 'text'; text: string }
    | { kind: 'image'; id: string }
    | { kind: 'mark'; mark: Mark; value: string; children: FxpNode[] };

export interface ParsedMarkup {
    nodes: FxpNode[];
    changed: boolean;
}

interface Frame {
    mark: Mark;
    value: string;
    start: number;
    children: FxpNode[];
}

export function photoId(value: string): string | null {
    if (PHOTO_ID.test(value)) return value;
    try {
        const url = new URL(value, SITE_ORIGIN);
        if (url.origin !== SITE_ORIGIN || url.username || url.password || url.search ||
            (url.hash && url.hash !== IMAGE_FRAGMENT)) return null;
        const match = /^\/image\/([1-9][0-9]{0,14})\/?$/.exec(url.pathname);
        return match?.[1] ?? null;
    } catch (error) {
        if (error instanceof TypeError) return null;
        throw error;
    }
}

export function imageReference(id: string): string {
    if (!PHOTO_ID.test(id)) throw new Error('Invalid FicRol photo ID');
    return SITE_ORIGIN + '/image/' + id + IMAGE_FRAGMENT;
}

export function markedPhotoId(value: string): string | null {
    if (!value.endsWith(IMAGE_FRAGMENT)) return null;
    return photoId(value);
}

function markValue(name: string, value: string, allowMedia: boolean): Mark | null {
    switch (name) {
        case 'b': case 'i': case 'u': case 's':
            return value === '' ? name : null;
        case 'color': return HEX.test(value) ? name : null;
        case 'gradient': {
            const colours = value.split(',');
            return colours.length === 2 && colours.every(colour => HEX.test(colour)) ? name : null;
        }
        case 'font': return ['serif', 'sans-serif', 'monospace'].includes(value) ? name : null;
        case 'spoiler': return allowMedia && value === '' ? name : null;
        default: return null;
    }
}

function appendText(nodes: FxpNode[], text: string): void {
    if (!text) return;
    const last = nodes.at(-1);
    if (last?.kind === 'text') last.text += text;
    else nodes.push({ kind: 'text', text });
}

/** Only complete, validated pairs become formatting; unmatched markup remains visible. */
export function parseMarkup(text: string, allowMedia = true): ParsedMarkup {
    const literal = (): ParsedMarkup => ({ nodes: [{ kind: 'text', text }], changed: false });
    if (text.length > 32_768) return literal();
    const tokens = /\[(\/?)(b|i|u|s|color|gradient|font|spoiler)(?:=([^\]\r\n]{1,80}))?\]|\[fp:img:([1-9][0-9]{0,14})\]|https:\/\/ficrol\.com\/image\/([1-9][0-9]{0,14})#fxp-img-v1(?![\w-])/gi;
    const root: FxpNode[] = [];
    const stack: Frame[] = [];
    const current = (): FxpNode[] => stack.at(-1)?.children ?? root;
    let cursor = 0;
    let count = 0;
    for (const token of text.matchAll(tokens)) {
        if (++count > 256) return literal();
        const raw = token[0];
        const index = token.index;
        appendText(current(), text.slice(cursor, index));
        cursor = index + raw.length;
        const id = token[4] ?? token[5];
        if (id) {
            if (allowMedia) current().push({ kind: 'image', id });
            else appendText(current(), raw);
            continue;
        }
        const name = (token[2] ?? '').toLowerCase();
        const value = (token[3] ?? '').toLowerCase();
        const frame = stack.at(-1);
        if (token[1] === '/') {
            if (!frame || frame.mark !== name || value) {
                appendText(current(), raw);
                continue;
            }
            stack.pop();
            current().push({ kind: 'mark', mark: frame.mark, value: frame.value, children: frame.children });
            continue;
        }
        const mark = markValue(name, value, allowMedia);
        if (!mark) {
            appendText(current(), raw);
            continue;
        }
        if (stack.length === 8) return literal();
        stack.push({ mark, value, start: index, children: [] });
    }
    const unmatched = stack[0];
    if (unmatched) appendText(root, text.slice(unmatched.start));
    else appendText(root, text.slice(cursor));
    return { nodes: root, changed: root.some(node => node.kind !== 'text') };
}

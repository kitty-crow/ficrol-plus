import { FONTS, GRADIENT_ANGLES, parseMarkup } from './protocol.ts';
import type { FxpNode, Mark, ParsedMarkup } from './protocol.ts';

interface NameMark { mark: Mark; value: string }
const SIMPLE: Readonly<Record<string, Mark>> = { B:'b', I:'i', U:'u', S:'s', P:'sup', Q:'sub' };

function decodeNumber(code: string, raw: string): NameMark | null {
    if (!/^\d{2}$/.test(raw)) return null;
    const value = Number(raw);
    if (code === 'F') {
        const font = FONTS[value] ?? null;
        return font ? { mark:'font', value:font } : null;
    }
    return value >= 10 && value <= 32 ? { mark:'size',value:String(value) } : null;
}
function decodeColour(code: string, raw: string): NameMark | null {
    const colours = raw.slice(0, code === 'D' ? 12 : raw.length);
    if (!/^[0-9a-f]+$/i.test(colours)) return null;
    const first = '#' + colours.slice(0,6).toLowerCase();
    if (code === 'C' || code === 'H') return { mark:code === 'C' ? 'color' : 'highlight',value:first };
    const second = '#' + colours.slice(6,12).toLowerCase();
    if (code === 'G') return { mark:'gradient',value:first + ',' + second };
    const angle = GRADIENT_ANGLES[Number(raw.charAt(12))] ?? null;
    return angle !== null && /^\d$/.test(raw.charAt(12)) ? { mark:'bggradient',value:first + ',' + second + ',' + angle } : null;
}
function decode(payload: string): NameMark[] | null {
    const marks: NameMark[] = [];
    let cursor = 0;
    while (cursor < payload.length && marks.length < 12) {
        const code = payload.charAt(cursor++);
        const simple = SIMPLE[code] ?? null;
        if (simple) { marks.push({ mark:simple, value:'' }); continue; }
        const numeric = code === 'F' || code === 'Z';
        const width = code === 'C' || code === 'H' ? 6 : code === 'G' ? 12 : code === 'D' ? 13 : numeric ? 2 : 0;
        if (!width || cursor + width > payload.length) return null;
        const raw = payload.slice(cursor, cursor + width);
        cursor += width;
        const mark = numeric ? decodeNumber(code,raw) : decodeColour(code,raw);
        if (!mark) return null;
        marks.push(mark);
    }
    return cursor === payload.length && marks.length > 0 && new Set(marks.map(mark => mark.mark)).size === marks.length ? marks : null;
}

function encode(mark: Mark, value: string): string {
    for (const [code, kind] of Object.entries(SIMPLE)) if (kind === mark && !value) return code;
    if (mark === 'font') {
        const index = FONTS.findIndex(font => font === value);
        return index < 0 ? '' : 'F' + String(index).padStart(2,'0');
    }
    if (mark === 'size') return /^(1[0-9]|2[0-9]|3[0-2])$/.test(value) ? 'Z' + value : '';
    const [first = '', second = '', angle = '', ...rest] = value.split(',');
    if (rest.length || !/^#[0-9a-f]{6}$/i.test(first)) return '';
    if (mark === 'color' || mark === 'highlight') return second || angle ? '' : (mark === 'color' ? 'C' : 'H') + first.slice(1).toUpperCase();
    if (!/^#[0-9a-f]{6}$/i.test(second)) return '';
    const pair = first.slice(1).toUpperCase() + second.slice(1).toUpperCase();
    if (mark === 'gradient') return angle ? '' : 'G' + pair;
    if (mark === 'bggradient') {
        const index = GRADIENT_ANGLES.findIndex(direction => String(direction) === angle);
        return index < 0 ? '' : 'D' + pair + index;
    }
    return '';
}

function styled(text: string, marks: NameMark[]): FxpNode {
    let node: FxpNode = { kind:'text', text };
    for (const mark of marks.slice().reverse()) node = { kind:'mark', mark:mark.mark, value:mark.value, children:[node] };
    return node;
}

/** Compact suffixes apply to the preceding run; paired FXN tokens allow selected runs in chat. */
export function parseNames(text: string): ParsedMarkup {
    const literal = (): ParsedMarkup => ({ nodes:[{ kind:'text', text }], changed:false });
    if (text.length > 32768 || !text.includes('¤')) return literal();
    const nodes: FxpNode[] = [];
    let cursor = 0;
    let count = 0;
    const tokens = Array.from(text.matchAll(/¤1([A-Za-z0-9]{1,96})¤|¤0¤/g));
    for (let i = 0; i < tokens.length; i++) {
        if (++count > 256) return literal();
        const token = tokens[i] ?? null;
        if (!token || token.index < cursor) continue;
        const marks = decode(token[1] ?? '');
        if (!marks) continue;
        const end = token.index + token[0].length;
        const next = tokens[i+1] ?? null;
        if (next && next[0] === '¤0¤' && next.index > end) {
            nodes.push({ kind:'text', text:text.slice(cursor,token.index) });
            nodes.push(styled(text.slice(end,next.index),marks));
            cursor = next.index + next[0].length;
            i++;
            continue;
        }
        if (token.index <= cursor) continue;
        const previous = text.slice(cursor,token.index);
        if (previous.includes('¤')) continue;
        nodes.push(styled(previous,marks));
        cursor = end;
    }
    if (cursor < text.length) nodes.push({ kind:'text', text:text.slice(cursor) });
    return { nodes:nodes.filter(node => node.kind !== 'text' || node.text !== ''), changed:nodes.some(node => node.kind === 'mark') };
}

function plain(node: FxpNode): string {
    if (node.kind === 'text') return node.text;
    return node.kind === 'mark' ? node.children.map(plain).join('') : '';
}

export function removeNameFormatting(text: string): string {
    return parseNames(text).nodes.map(plain).join('');
}

/** The profile field always stores a single, compact suffix. */
export function formatName(text: string, mark: Mark, value: string): string {
    const code = encode(mark,value);
    if (!code) return text;
    const match = /¤1([A-Za-z0-9]{1,96})¤$/.exec(text);
    const previous = match ? decode(match[1] ?? '') : null;
    const base = previous ? text.slice(0,match ? match.index : 0) : removeNameFormatting(text);
    const existing = previous ?? [];
    const same = existing.some(item => item.mark === mark && item.value.toLowerCase() === value.toLowerCase());
    const next = existing.filter(item => item.mark !== mark).map(item => encode(item.mark,item.value));
    if (!same) next.push(code);
    return base + (next.length ? '¤1' + next.join('') + '¤' : '');
}

export function nameWrappers(mark: Mark, value: string): [string,string] {
    const code = encode(mark,value);
    return code ? ['¤1' + code + '¤','¤0¤'] : ['',''];
}


/** Combine independent FXN and FXP spans without relaxing publication restrictions. */
export function parseCombinedMarkup(text: string, allowMedia: boolean, allowFormatting: boolean): ParsedMarkup {
    const parsed = parseMarkup(text,allowMedia,allowFormatting);
    if (!allowFormatting) return parsed;
    let changed = parsed.changed;
    const transform = (node: FxpNode): FxpNode[] => {
        if (node.kind === 'text') {
            const names = parseNames(node.text);
            changed ||= names.changed;
            return names.nodes;
        }
        if (node.kind === 'mark') return [{ ...node, children:node.children.flatMap(transform) }];
        return [node];
    };
    const nodes = parsed.nodes.flatMap(transform);
    return { nodes, changed };
}

export function formatNameSelection(text: string, mark: Mark, value: string): string {
    const existing = /^¤1([A-Za-z0-9]{1,96})¤([\s\S]+)¤0¤$/.exec(text);
    if (existing && decode(existing[1] ?? '') && !(existing[2] ?? '').includes('¤')) {
        const base = existing[2] ?? '';
        const result = formatName(base + '¤1' + (existing[1] ?? '') + '¤',mark,value);
        const suffix = /¤1([A-Za-z0-9]{1,96})¤$/.exec(result);
        return suffix ? '¤1' + (suffix[1] ?? '') + '¤' + base + '¤0¤' : result;
    }
    const [open,close] = nameWrappers(mark,value);
    return open ? open + text + close : text;
}

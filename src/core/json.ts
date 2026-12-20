/** JSON data with explicit null and checked property access. */
export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;
export interface JsonObject { [key: string]: JsonValue }

export function jsonObject(value: JsonValue): JsonObject | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

export function jsonField(value: JsonValue, key: string): JsonValue {
    const object = jsonObject(value);
    return object && Object.hasOwn(object, key) ? object[key] ?? null : null;
}

export function jsonArray(value: JsonValue): JsonValue[] {
    return Array.isArray(value) ? value : [];
}

/** Decode JSON without an untyped native parse result. Invalid syntax throws. */
export function decodeJSON(source: string): JsonValue {
    let offset = 0;
    const whitespace = /[\x20\t\r\n]*/y;
    const token = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null/y;
    function skip(): void {
        whitespace.lastIndex = offset;
        whitespace.exec(source);
        offset = whitespace.lastIndex;
    }
    function take(character: string): boolean {
        skip();
        if (source.charAt(offset) !== character) return false;
        offset++;
        return true;
    }
    function require(character: string): void {
        if (!take(character)) throw new SyntaxError('Expected ' + character + ' at ' + offset);
    }
    function scalar(): JsonValue {
        skip();
        token.lastIndex = offset;
        const match = token.exec(source);
        if (!match) throw new SyntaxError('Invalid JSON token at ' + offset);
        offset = token.lastIndex;
        const raw = match[0] ?? '';
        if (raw === 'null') return null;
        if (raw === 'true') return true;
        if (raw === 'false') return false;
        if (!raw.startsWith('"')) return Number(raw);
        return raw.slice(1, -1).replace(/\\(?:u([0-9a-fA-F]{4})|(["\\/bfnrt]))/g,
            (escape: string, hex: string | null, short: string | null): string => {
                if (hex) return String.fromCharCode(Number.parseInt(hex, 16));
                switch (short) {
                    case 'b': return '\b';
                    case 'f': return '\f';
                    case 'n': return '\n';
                    case 'r': return '\r';
                    case 't': return '\t';
                    default: return escape.slice(1);
                }
            });
    }
    function array(depth: number): JsonValue[] {
        const items: JsonValue[] = [];
        if (take(']')) return items;
        do { items.push(value(depth)); } while (take(','));
        require(']');
        return items;
    }
    function object(depth: number): JsonObject {
        const entries = new Map<string, JsonValue>();
        if (take('}')) return {};
        do {
            const key = scalar();
            if (typeof key !== 'string') throw new SyntaxError('Expected JSON property name');
            require(':');
            entries.set(key, value(depth));
        } while (take(','));
        require('}');
        return Object.fromEntries(entries);
    }
    function value(depth: number): JsonValue {
        if (depth > 128) throw new SyntaxError('JSON nesting limit exceeded');
        if (take('[')) return array(depth + 1);
        if (take('{')) return object(depth + 1);
        return scalar();
    }
    const result = value(0);
    skip();
    if (offset !== source.length) throw new SyntaxError('Unexpected trailing JSON data');
    return result;
}

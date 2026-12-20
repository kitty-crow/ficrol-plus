import type { JsonValue } from './json.ts';

export interface Preferences {
    autoScroll: boolean;
    showEncryptionNotice: boolean;
    compactFooter: boolean;
}

export const DEFAULT_PREFERENCES: Readonly<Preferences> = {
    autoScroll: true,
    showEncryptionNotice: true,
    compactFooter: true
};

export function normalisePreferences(value: JsonValue | Partial<Preferences>, fallback: Readonly<Preferences> = DEFAULT_PREFERENCES): Preferences {
    const autoScroll = value && typeof value === 'object' && 'autoScroll' in value ? value.autoScroll ?? null : null;
    const showEncryptionNotice = value && typeof value === 'object' && 'showEncryptionNotice' in value ? value.showEncryptionNotice ?? null : null;
    const compactFooter = value && typeof value === 'object' && 'compactFooter' in value ? value.compactFooter ?? null : null;
    return {
        autoScroll: typeof autoScroll === 'boolean' ? autoScroll : fallback.autoScroll,
        showEncryptionNotice: typeof showEncryptionNotice === 'boolean' ? showEncryptionNotice : fallback.showEncryptionNotice,
        compactFooter: typeof compactFooter === 'boolean' ? compactFooter : fallback.compactFooter
    };
}

export interface Platform {
    readonly name: string;
    readonly version: string;
    getPreferences(): Preferences;
    savePreferences(preferences: Preferences): void;
    onPreferences(listener: (preferences: Preferences) => void): () => void;
    openNativeSettings: (() => void) | null;
    ready(): void;
}

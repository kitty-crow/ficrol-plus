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

export function normalisePreferences(value: unknown, fallback: Readonly<Preferences> = DEFAULT_PREFERENCES): Preferences {
    if (typeof value !== 'object' || value === null) return { ...fallback };
    return {
        autoScroll: 'autoScroll' in value && typeof value.autoScroll === 'boolean' ? value.autoScroll : fallback.autoScroll,
        showEncryptionNotice: 'showEncryptionNotice' in value && typeof value.showEncryptionNotice === 'boolean' ?
            value.showEncryptionNotice : fallback.showEncryptionNotice,
        compactFooter: 'compactFooter' in value && typeof value.compactFooter === 'boolean' ?
            value.compactFooter : fallback.compactFooter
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

import { decodeJSON } from '../core/json.ts';
import { DEFAULT_PREFERENCES, normalisePreferences } from '../core/preferences.ts';
import type { Platform, Preferences } from '../core/preferences.ts';

// These are only display preferences, not credentials or account data.
// Origin-local storage keeps the content script independent of vendor extension APIs.
const STORAGE_KEY = 'ficrol.plus.preferences.v1';

function read(): Preferences {
    const fallback = { ...DEFAULT_PREFERENCES, compactFooter: matchMedia('(max-width: 767px)').matches };
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw === null ? fallback : normalisePreferences(decodeJSON(raw), fallback);
    } catch {
        console.warn('FicRol Plus could not read preferences');
        return fallback;
    }
}

export function browserPlatform(version: string): Platform {
    let current = read();
    const listeners = new Set<(preferences: Preferences) => void>();
    return {
        name: 'FicRol Plus!',
        version,
        getPreferences: (): Preferences => ({ ...current }),
        savePreferences(preferences: Preferences): void {
            current = { ...preferences };
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
            } catch {
                console.warn('FicRol Plus could not save preferences');
            }
            for (const listener of listeners) listener({ ...current });
        },
        onPreferences(listener: (preferences: Preferences) => void): () => void {
            listeners.add(listener);
            const storageChanged = (event: StorageEvent): void => {
                if (event.key !== STORAGE_KEY && event.key !== null) return;
                current = read();
                listener({ ...current });
            };
            window.addEventListener('storage', storageChanged);
            return () => {
                listeners.delete(listener);
                window.removeEventListener('storage', storageChanged);
            };
        },
        openNativeSettings: null,
        ready(): void { /* No native handshake is required in a browser. */ }
    };
}

import { DEFAULT_PREFERENCES, normalisePreferences } from '../core/preferences.ts';
import type { Platform, Preferences } from '../core/preferences.ts';

// These are only display preferences, not credentials or account data.
// Origin-local storage keeps the content script independent of vendor extension APIs.
const STORAGE_KEY = 'ficrol.plus.preferences.v1';

function read(): Preferences {
    const fallback = { ...DEFAULT_PREFERENCES, compactFooter: matchMedia('(max-width: 767px)').matches };
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw === null ? fallback : normalisePreferences(JSON.parse(raw), fallback);
    } catch (error) {
        console.warn('FicRol Plus could not read preferences', error);
        return fallback;
    }
}

export function browserPlatform(version: string): Platform {
    let current = read();
    const listeners = new Set<(preferences: Preferences) => void>();
    return {
        name: 'FicRol Plus!',
        version,
        getPreferences: () => ({ ...current }),
        savePreferences(preferences) {
            current = { ...preferences };
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
            } catch (error) {
                console.warn('FicRol Plus could not save preferences', error);
            }
            for (const listener of listeners) listener({ ...current });
        },
        onPreferences(listener) {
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
        ready() { /* No native handshake is required in a browser. */ }
    };
}

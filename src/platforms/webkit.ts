import { DEFAULT_PREFERENCES, normalisePreferences } from '../core/preferences.ts';
import type { Platform, Preferences } from '../core/preferences.ts';

type NativeAction = 'open' | 'chatAutoScroll';

interface WebKitBridge {
    messageHandlers?: { ficrolNativeSettings?: { postMessage(action: NativeAction): void } };
}

declare global {
    interface Window {
        webkit?: WebKitBridge;
        ficrolChatScroll?: {
            setAutoScroll(enabled: boolean): void;
            setShowEncryptionNotice(enabled: boolean): void;
        };
        ficrolPlus?: { setPreferences(preferences: Partial<Preferences>): void };
        ficrolPlusVersion?: string;
    }
}

/** UserDefaults remains authoritative; never write native settings into page storage. */
export function webkitPlatform(version: string): Platform {
    let preferences: Preferences = { ...DEFAULT_PREFERENCES };
    const listeners = new Set<(preferences: Preferences) => void>();
    function apply(update: Partial<Preferences>): void {
        preferences = normalisePreferences(update, preferences);
        for (const listener of listeners) listener({ ...preferences });
    }
    function post(action: NativeAction): void {
        window.webkit?.messageHandlers?.ficrolNativeSettings?.postMessage(action);
    }
    // Existing Swift bridge methods remain available until Swift consumes the shared API.
    window.ficrolChatScroll = {
        setAutoScroll: enabled => apply({ autoScroll: enabled }),
        setShowEncryptionNotice: enabled => apply({ showEncryptionNotice: enabled })
    };
    window.ficrolPlus = { setPreferences: apply };
    return {
        name: 'FicRol Plus! for iOS',
        version,
        getPreferences: () => ({ ...preferences }),
        savePreferences: apply,
        onPreferences(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        openNativeSettings: () => post('open'),
        ready: () => post('chatAutoScroll')
    };
}

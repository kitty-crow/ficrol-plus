import { DEFAULT_PREFERENCES, normalisePreferences } from '../core/preferences.ts';
import type { Platform, Preferences } from '../core/preferences.ts';

type NativeAction = 'open' | 'chatAutoScroll';

interface WebKitBridge {
    messageHandlers: { ficrolNativeSettings: { postMessage(action: NativeAction): void } | null } | null;
}

declare global {
    interface Window {
        webkit: WebKitBridge | null;
        ficrolChatScroll: {
            setAutoScroll(enabled: boolean): void;
            setShowEncryptionNotice(enabled: boolean): void;
        } | null;
        ficrolPlus: { setPreferences(preferences: Partial<Preferences>): void } | null;
        ficrolPlusVersion: string | null;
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
        const bridge = window.webkit ?? null;
        const handlers = bridge ? bridge.messageHandlers ?? null : null;
        const settings = handlers ? handlers.ficrolNativeSettings ?? null : null;
        if (settings) settings.postMessage(action);
    }
    // Existing Swift bridge methods remain available until Swift consumes the shared API.
    window.ficrolChatScroll = {
        setAutoScroll: (enabled: boolean): void => apply({ autoScroll: enabled }),
        setShowEncryptionNotice: (enabled: boolean): void => apply({ showEncryptionNotice: enabled })
    };
    window.ficrolPlus = { setPreferences: apply };
    return {
        name: 'FicRol Plus! for iOS',
        version,
        getPreferences: () => ({ ...preferences }),
        savePreferences: apply,
        onPreferences(listener: (preferences: Preferences) => void): () => void {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        openNativeSettings: () => post('open'),
        ready: () => post('chatAutoScroll')
    };
}

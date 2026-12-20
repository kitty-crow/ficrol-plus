import type { Platform } from './preferences.ts';
import { isFicRol } from './site.ts';
import { Chat } from '../features/chat/chat.ts';
import { InfoMenu } from '../features/info/menu.tsx';
import { installAutofill } from '../features/autofill.ts';
import { FxpRenderer } from '../features/fxp/render.tsx';
import { FxpComposer } from '../features/attachments/composer.tsx';

let installed = false;

/** The shared runtime is independent of extension APIs and of the Swift bridge. */
export function install(platform: Platform): void {
    if (!isFicRol() || installed || !document.body || !document.head) return;
    installed = true;
    const preferences = platform.getPreferences();
    const chat = new Chat(preferences);
    const menu = new InfoMenu(platform, preferences);
    const uninstallAutofill = installAutofill();
    const renderer = new FxpRenderer();
    const composer = new FxpComposer();
    const unsubscribe = platform.onPreferences(next => {
        chat.setPreferences(next);
        menu.setPreferences(next);
    });
    function dispose(event: PageTransitionEvent): void {
        if (event.persisted) return;
        unsubscribe();
        uninstallAutofill();
        composer.dispose();
        renderer.dispose();
        menu.dispose();
        chat.dispose();
        installed = false;
        window.removeEventListener('pagehide', dispose);
    }
    window.addEventListener('pagehide', dispose);
    platform.ready();
}

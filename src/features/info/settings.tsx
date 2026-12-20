import type { Platform, Preferences } from '../../core/preferences.ts';
import { render2Frag } from '../../core/reactHelpers.tsx';

function nativeSettings(open: () => void): DocumentFragment {
    const fragment = render2Frag(<button id="ficrol-native-settings" type="button">Ajustes de la aplicación</button>);
    const button = fragment.querySelector('button');
    if (!button) return fragment;
    button.addEventListener('click', event => {
        if (event.isTrusted) open();
    });
    return fragment;
}

export function renderSettings(platform: Platform, preferences: Preferences, change: (preferences: Preferences) => void): DocumentFragment {
    if (platform.openNativeSettings) return nativeSettings(platform.openNativeSettings);
    const fragment = render2Frag(
        <div id="ficrol-plus-settings">
            <fieldset>
                <legend>Ajustes de FicRol Plus!</legend>
                <label><input type="checkbox" name="autoScroll" defaultChecked={preferences.autoScroll} /> Desplazamiento automático</label>
                <label><input type="checkbox" name="showEncryptionNotice" defaultChecked={preferences.showEncryptionNotice} /> Mostrar aviso de cifrado</label>
                <label><input type="checkbox" name="compactFooter" defaultChecked={preferences.compactFooter} /> Menú de información compacto</label>
            </fieldset>
        </div>
    );
    for (const input of fragment.querySelectorAll('input')) {
        input.addEventListener('change', () => {
            if (input.name === 'autoScroll' || input.name === 'showEncryptionNotice' || input.name === 'compactFooter') {
                change({ ...platform.getPreferences(), [input.name]: input.checked });
            }
        });
    }
    return fragment;
}

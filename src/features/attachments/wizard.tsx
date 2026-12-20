import { render2Frag } from '../../core/reactHelpers.tsx';
import { SITE_ORIGIN } from '../../core/site.ts';
import { ALBUM_NAME, imageReference, photoId } from '../fxp/protocol.ts';
import { bindModal } from '../fxp/theme.ts';
import { PhotoResolver } from '../fxp/photos.ts';
import { albumFileInput, albumLink, albumListURL, albumLocation, characterName, createAlbumControl,
    fillCreationForm, findCreationForm, isRasterFile, markUploadHidden, profileHideControl, photoIds, sameCharacter } from './album.ts';
import type { AlbumLocation } from './album.ts';

const STYLE = `
.fxp-dialog h2 {font-size:1.15rem;margin:0;}
.fxp-dialog fieldset {border:1px solid #8886;border-radius:8px;margin:12px 0;padding:10px;display:grid;gap:8px;}
.fxp-dialog legend {font-size:1rem;width:auto;padding:0 5px;}
.fxp-dialog label {display:grid;gap:4px;}
.fxp-dialog label.fxp-check {display:flex;align-items:flex-start;}
.fxp-dialog button {min-height:36px;margin:3px;}
.fxp-dialog input:not([type=checkbox]) {max-width:100%;width:100%;padding:5px;}
.fxp-dialog iframe {width:100%;height:min(380px,42vh);border:1px solid #8886;border-radius:6px;}
.fxp-dialog .fxp-status {min-height:1.5em;margin:8px 0;}
.fxp-controls {display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin:4px 0;}
.fxp-controls button {font:inherit;font-size:.85em;min-height:30px;}
`;

interface Controls {
    dialog: HTMLDialogElement;
    frame: HTMLIFrameElement;
    status: HTMLElement;
    character: HTMLInputElement;
    file: HTMLInputElement;
    public: HTMLInputElement;
    existing: HTMLInputElement;
    upload: HTMLButtonElement;
}

function controls(fragment: DocumentFragment): Controls {
    const dialog = fragment.querySelector('dialog');
    if (!dialog) throw new Error('Missing FXP attachment dialog');
    const frame = dialog.querySelector('iframe');
    const status = dialog.querySelector<HTMLElement>('.fxp-status');
    const character = dialog.querySelector<HTMLInputElement>('[name=character]');
    const file = dialog.querySelector<HTMLInputElement>('[name=photo]');
    const publicFlag = dialog.querySelector<HTMLInputElement>('[name=public]');
    const existing = dialog.querySelector<HTMLInputElement>('[name=existing]');
    const upload = dialog.querySelector<HTMLButtonElement>('[data-action=upload]');
    if (!dialog || !frame || !status || !character || !file || !publicFlag || !existing || !upload) {
        throw new Error('Missing FXP attachment controls');
    }
    return { dialog, frame, status, character, file, public: publicFlag, existing, upload };
}

function namedAlbum(doc: Document): boolean {
    return Array.from(doc.querySelectorAll('h1,h2,h3,h4,.card-header,.album-title'))
        .some(element => element.textContent.trim() === ALBUM_NAME);
}

function navigateAlbum(frame: HTMLIFrameElement, url: string): void {
    if (frame.src !== url) frame.src = url;
}

export class AttachmentWizard {
    private readonly style = document.createElement('style');
    private resolver = new PhotoResolver();
    private active: Controls | null = null;
    private observer: MutationObserver | null = null;
    private releaseTheme: (() => void) | null = null;
    private character = '';
    private album: AlbumLocation | null = null;
    private openedCreation = false;
    private submittedCreation = false;
    private before: Set<string> | null = null;
    private finishing = false;
    private candidateAttempt = '';
    private preHidden = false;
    private hideClicked = false;
    private hideMenuOpened = false;
    private hidePageOpened = false;
    private insert: ((reference: string) => boolean) | null = null;

    constructor() {
        this.style.textContent = STYLE;
        document.head.append(this.style);
    }

    open(insert: (reference: string) => boolean, anchor: HTMLElement): void {
        this.close();
        this.resolver = new PhotoResolver();
        const fragment = render2Frag(
            <dialog className="fxp-modal fxp-dialog" aria-label="Adjuntar una escena con FicRol Plus">
                <h2>Adjuntar escena</h2>
                <p>Las imágenes del álbum {ALBUM_NAME} son públicas, también cuando se enlazan desde un chat privado. Las escenas nuevas se ocultan del perfil.</p>
                <fieldset>
                    <legend>Usar una escena existente</legend>
                    <label>Enlace o ID de FicRol<input name="existing" placeholder={SITE_ORIGIN + '/image/123'} /></label>
                    <button className="btn btn-primary" type="button" data-action="existing">Insertar enlace</button>
                </fieldset>
                <fieldset>
                    <legend>Subir al álbum {ALBUM_NAME}</legend>
                    <label>Tu personaje (nombre de usuario o enlace de perfil)<input name="character" autoComplete="off" /></label>
                    <label>Imagen<input name="photo" type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" /></label>
                    <button className="btn btn-secondary" type="button" data-action="find">Buscar o crear álbum público</button>
                    <iframe title="Álbum de FicRol" sandbox="allow-same-origin allow-scripts allow-forms" hidden />
                    <label className="fxp-check"><input name="public" type="checkbox" /> Confirmo que es mi álbum público {ALBUM_NAME} y que deseo compartir esta imagen públicamente.</label>
                    <button className="btn btn-primary" type="button" data-action="upload" disabled>Subir imagen al álbum</button>
                    <button className="btn btn-secondary" type="button" data-action="manual">Abrir álbum en otra pestaña</button>
                </fieldset>
                <p className="fxp-status" role="status" aria-live="polite" />
                <button className="btn btn-secondary" type="button" data-action="close">Cerrar</button>
            </dialog>
        );
        this.active = controls(fragment);
        this.insert = insert;
        const { dialog, frame } = this.active;
        dialog.addEventListener('close', () => this.close());
        dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); });
        frame.addEventListener('load', () => this.watchFrame());
        for (const button of dialog.querySelectorAll<HTMLButtonElement>('button[data-action]')) {
            button.addEventListener('click', event => { if (event.isTrusted) this.action(button.dataset.action ?? ''); });
        }
        document.body.append(fragment);
        this.releaseTheme = bindModal(dialog, anchor);
        dialog.showModal();
    }

    dispose(): void {
        this.close();
        this.style.remove();
    }

    private close(): void {
        if (this.releaseTheme) this.releaseTheme();
        this.releaseTheme = null;
        if (this.observer) this.observer.disconnect();
        this.observer = null;
        const current = this.active;
        this.active = null;
        this.insert = null;
        this.character = '';
        this.album = null;
        this.before = null;
        this.candidateAttempt = '';
        this.preHidden = this.hideClicked = this.hideMenuOpened = this.hidePageOpened = false;
        this.openedCreation = this.submittedCreation = this.finishing = false;
        if (current) current.dialog.remove();
    }

    private status(text: string): void {
        if (this.active) this.active.status.textContent = text;
    }

    private action(action: string): void {
        switch (action) {
            case 'existing': this.insertExisting(); break;
            case 'find': this.find(); break;
            case 'upload': this.upload(); break;
            case 'manual': this.openManual(); break;
            case 'close': this.close(); break;
        }
    }

    private insertExisting(): void {
        if (!this.active) return;
        const id = photoId(this.active.existing.value.trim());
        if (this.candidateAttempt && id === this.candidateAttempt) { this.status('Confirma primero que la escena nueva está oculta del perfil en el panel.'); return; }
        if (!id) { this.status('Introduce un enlace válido de FicRol o un ID de escena.'); return; }
        this.resolver = new PhotoResolver();
        this.finishPhoto(id);
    }

    private find(): void {
        const current = this.active;
        const character = current ? characterName(current.character.value) : null;
        if (!current || !character) { this.status('Indica el perfil de tu propio personaje.'); return; }
        if (this.before || (this.submittedCreation && sameCharacter(character, this.character))) {
            this.status('Ya se ha iniciado una operación en FicRol. Termina el proceso en el álbum o pega el enlace.'); return;
        }
        this.character = character;
        this.album = null;
        this.openedCreation = this.submittedCreation = false;
        current.public.checked = false;
        current.upload.disabled = true;
        current.frame.hidden = false;
        current.frame.src = albumListURL(character);
        this.status('Buscando el álbum en el perfil indicado…');
    }

    private openManual(): void {
        const character = this.active ? characterName(this.active.character.value) : null;
        if (!character) { this.status('Indica el perfil de tu personaje.'); return; }
        window.open(this.album ? this.album.url : albumListURL(character), '_blank', 'noopener,noreferrer');
        this.status('Crea o abre el álbum público en FicRol, sube la imagen, selecciona Ocultar del perfil y pega el enlace de la escena arriba.');
    }

    private watchFrame(): void {
        if (this.observer) this.observer.disconnect();
        const doc = this.active ? this.active.frame.contentDocument : null;
        if (!doc || !doc.body || !doc.URL.startsWith(SITE_ORIGIN + '/')) {
            this.status('No se puede acceder al álbum aquí. Ábrelo en otra pestaña y pega el enlace de la escena.');
            return;
        }
        this.observer = new MutationObserver(() => this.inspect(doc));
        this.observer.observe(doc.body, { childList: true, subtree: true, attributes: true });
        this.inspect(doc);
    }

    private inspect(doc: Document): void {
        const current = this.active;
        if (!current || current.frame.contentDocument !== doc || !this.character || this.finishing) return;
        if (this.candidateAttempt && photoId(doc.URL) === this.candidateAttempt) {
            this.inspectHidden(doc, this.candidateAttempt);
            return;
        }
        const location = albumLocation(doc.URL);
        if (location && sameCharacter(location.character, this.character) &&
            ((this.album !== null && this.album.id === location.id) || namedAlbum(doc))) {
            this.album = location;
            this.inspectAlbum(doc);
            return;
        }
        const found = albumLink(doc, this.character);
        if (found) {
            this.album = found;
            navigateAlbum(current.frame, found.url);
            return;
        }
        if (this.before) return;
        this.inspectCreation(doc);
    }

    private inspectCreation(doc: Document): void {
        const current = this.active;
        if (!current || !this.character || !doc.URL.toLowerCase().startsWith(SITE_ORIGIN + '/character/' + this.character.toLowerCase() + '/')) return;
        const form = findCreationForm(doc);
        if (form && this.openedCreation && !this.submittedCreation) {
            this.submittedCreation = true;
            fillCreationForm(form);
            this.status('Creando el álbum público mediante el formulario de FicRol…');
            return;
        }
        const create = this.openedCreation ? null : createAlbumControl(doc);
        if (create) {
            this.openedCreation = true;
            create.click();
            this.status('Buscando el formulario de creación de álbum…');
            return;
        }
        this.status('Si el álbum no aparece, créalo en el panel de FicRol con el nombre ' + ALBUM_NAME + ' y privacidad pública.');
    }

    private inspectAlbum(doc: Document): void {
        const current = this.active;
        if (!current) return;
        if (!this.before) {
            current.upload.disabled = !albumFileInput(doc);
            this.status(current.upload.disabled ? 'Abre el control de subida de escenas del álbum. Si no se reconoce, usa el panel de FicRol y pega el enlace.' :
                'Álbum encontrado. Selecciona tu imagen, confirma la visibilidad pública y pulsa Subir imagen.');
            return;
        }
        const before = this.before;
        const newPhotos = Array.from(photoIds(doc)).filter(id => !before.has(id));
        const candidate = newPhotos.length === 1 ? newPhotos[0] ?? null : null;
        if (candidate) {
            this.candidateAttempt = candidate;
            this.inspectHidden(doc, candidate);
            return;
        }
        if (newPhotos.length > 1) this.status('Han aparecido varias escenas. Pega el enlace de la que deseas insertar.');
    }

    private inspectHidden(doc: Document, id: string): void {
        const current = this.active;
        if (!current || this.finishing) return;
        const control = profileHideControl(doc, id);
        if (control.kind === 'hidden') { this.finishPhoto(id); return; }
        if (control.kind === 'menu' && !this.hideMenuOpened) {
            this.hideMenuOpened = true;
            control.element.click();
            this.status('Abriendo las opciones de la escena recién subida…');
            return;
        }
        if (control.kind === 'action' && !this.hideClicked) {
            this.hideClicked = true;
            control.element.click();
            this.status('Ocultando del perfil la escena recién subida…');
            // Native controls may change synchronously; observe the inverse action too.
            queueMicrotask(() => { if (this.active === current && current.frame.contentDocument === doc) this.inspectHidden(doc, id); });
            return;
        }
        if (control.kind === 'missing' && !this.hidePageOpened && photoId(doc.URL) !== id) {
            this.hidePageOpened = true;
            this.hideMenuOpened = false;
            current.frame.src = SITE_ORIGIN + '/image/' + id;
            this.status('Comprobando las opciones de visibilidad de la nueva escena…');
            return;
        }
        if (control.kind === 'missing' && this.preHidden && !this.hideClicked) { this.finishPhoto(id); return; }
        this.status('No se ha podido confirmar «Ocultar del perfil». Oculta esta escena en el panel antes de insertar su enlace.');
    }

    private upload(): void {
        const current = this.active;
        const doc = current ? current.frame.contentDocument : null;
        const files = current ? current.file.files : null;
        const file = files ? files.item(0) : null;
        const location = doc ? albumLocation(doc.URL) : null;
        if (!current || !doc || !this.album || !location || location.id !== this.album.id ||
            !sameCharacter(location.character, this.character) || !current.public.checked || !file || !isRasterFile(file) || this.before) {
            this.status('Selecciona una imagen válida y confirma que el álbum es público y pertenece a tu personaje.');
            return;
        }
        const input = albumFileInput(doc);
        if (!input) { this.status('Control de subida no reconocido. Usa el formulario de FicRol manualmente.'); return; }
        const hidden = markUploadHidden(input);
        if (hidden === 'failed') { this.status('No se pudo marcar Ocultar del perfil. Revisa la opción antes de subir.'); return; }
        this.preHidden = hidden === 'marked';
        const before = photoIds(doc);
        try {
            const transfer = new DataTransfer();
            transfer.items.add(file);
            input.files = transfer.files;
            this.before = before;
            current.upload.disabled = true;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            this.status('Archivo entregado al formulario de FicRol. Confirma la subida en el panel si FicRol lo solicita.');
        } catch {
            console.warn('FicRol Plus could not hand the file to the native control');
            this.status('No se puede completar la selección automática. Sube la imagen manualmente y pega su enlace.');
        }
    }

    private finishPhoto(id: string): void {
        this.complete(id).catch(() => {
            this.finishing = false;
            this.status('No se pudo completar la comprobación de la escena.');
            console.warn('FicRol Plus photo completion failed');
        });
    }

    private async complete(id: string): Promise<void> {
        if (this.finishing || !this.active) return;
        const active = this.active;
        this.finishing = true;
        this.status('Comprobando que la escena es accesible públicamente…');
        const url = await this.resolver.resolve(id);
        if (this.active !== active) return;
        this.finishing = false;
        if (!url) {
            this.status('FicRol no ha devuelto una escena pública accesible. Verifica la privacidad y pega su enlace.');
            return;
        }
        const reference = imageReference(id);
        if (this.insert && this.insert(reference)) { this.close(); return; }
        active.existing.value = reference;
        this.status('La escena está disponible. Copia el enlace; el editor ya no está disponible o ha alcanzado su límite.');
    }
}

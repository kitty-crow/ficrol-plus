import { render2Frag } from '../../core/reactHelpers.tsx';
import { SITE_ORIGIN } from '../../core/site.ts';
import { ALBUM_NAME, imageReference, photoId } from '../fxp/protocol.ts';
import { PhotoResolver } from '../fxp/photos.ts';
import { albumFileInput, albumLink, albumListURL, albumLocation, characterName, createAlbumControl,
    fillCreationForm, findCreationForm, isRasterFile, photoIds, sameCharacter } from './album.ts';
import type { AlbumLocation } from './album.ts';

const STYLE = `
.fxp-dialog {width:min(720px,92vw);max-height:90vh;overflow:auto;padding:16px;border:1px solid #8886;border-radius:12px;
background:Canvas;color:CanvasText;box-shadow:0 12px 40px #0005;}
.fxp-dialog::backdrop {background:#0007;}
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
    const frame = dialog?.querySelector('iframe');
    const status = dialog?.querySelector<HTMLElement>('.fxp-status');
    const character = dialog?.querySelector<HTMLInputElement>('[name=character]');
    const file = dialog?.querySelector<HTMLInputElement>('[name=photo]');
    const publicFlag = dialog?.querySelector<HTMLInputElement>('[name=public]');
    const existing = dialog?.querySelector<HTMLInputElement>('[name=existing]');
    const upload = dialog?.querySelector<HTMLButtonElement>('[data-action=upload]');
    if (!dialog || !frame || !status || !character || !file || !publicFlag || !existing || !upload) {
        throw new Error('Missing FXP attachment controls');
    }
    return { dialog, frame, status, character, file, public: publicFlag, existing, upload };
}

export class AttachmentWizard {
    private readonly style = document.createElement('style');
    private resolver = new PhotoResolver();
    private active: Controls | null = null;
    private observer: MutationObserver | null = null;
    private character = '';
    private album: AlbumLocation | null = null;
    private openedCreation = false;
    private submittedCreation = false;
    private before: Set<string> | null = null;
    private finishing = false;
    private candidateAttempt = '';
    private insert: ((reference: string) => boolean) | null = null;

    constructor() {
        this.style.textContent = STYLE;
        document.head.append(this.style);
    }

    open(insert: (reference: string) => boolean): void {
        this.close();
        this.resolver = new PhotoResolver();
        const fragment = render2Frag(
            <dialog className="fxp-dialog" aria-label="Adjuntar una escena con FicRol Plus">
                <h2>Adjuntar escena</h2>
                <p>Las imágenes del álbum {ALBUM_NAME} son públicas, también cuando se enlazan desde un chat privado.</p>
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
        dialog.showModal();
    }

    dispose(): void {
        this.close();
        this.style.remove();
    }

    private close(): void {
        this.observer?.disconnect();
        this.observer = null;
        const current = this.active;
        this.active = null;
        this.insert = null;
        this.character = '';
        this.album = null;
        this.before = null;
        this.candidateAttempt = '';
        this.openedCreation = this.submittedCreation = this.finishing = false;
        current?.dialog.remove();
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
        const id = photoId(this.active?.existing.value.trim() ?? '');
        if (!id) { this.status('Introduce un enlace válido de FicRol o un ID de escena.'); return; }
        this.resolver = new PhotoResolver();
        void this.complete(id);
    }

    private find(): void {
        const current = this.active;
        const character = characterName(current?.character.value ?? '');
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
        const character = characterName(this.active?.character.value ?? '');
        if (!character) { this.status('Indica el perfil de tu personaje.'); return; }
        window.open(this.album?.url ?? albumListURL(character), '_blank', 'noopener,noreferrer');
        this.status('Crea o abre el álbum público en FicRol, sube la imagen y pega el enlace de la escena arriba.');
    }

    private watchFrame(): void {
        this.observer?.disconnect();
        const doc = this.active?.frame.contentDocument;
        if (!doc?.body || !doc.URL.startsWith(SITE_ORIGIN + '/')) {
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
        const location = albumLocation(doc.URL);
        if (location && sameCharacter(location.character, this.character) &&
            (this.album?.id === location.id || this.namedAlbum(doc))) {
            this.album = location;
            this.inspectAlbum(doc);
            return;
        }
        const found = albumLink(doc, this.character);
        if (found) {
            this.album = found;
            if (current.frame.src !== found.url) current.frame.src = found.url;
            return;
        }
        if (this.before) return;
        this.inspectCreation(doc);
    }

    private namedAlbum(doc: Document): boolean {
        return Array.from(doc.querySelectorAll('h1,h2,h3,h4,.card-header,.album-title'))
            .some(element => element.textContent.trim() === ALBUM_NAME);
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
        if (!this.openedCreation) {
            const create = createAlbumControl(doc);
            if (create) {
                this.openedCreation = true;
                create.click();
                this.status('Buscando el formulario de creación de álbum…');
                return;
            }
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
        const newPhotos = Array.from(photoIds(doc)).filter(id => !this.before?.has(id));
        if (newPhotos.length === 1 && newPhotos[0] && newPhotos[0] !== this.candidateAttempt) {
            this.candidateAttempt = newPhotos[0];
            void this.complete(newPhotos[0]);
            return;
        }
        if (newPhotos.length > 1) this.status('Han aparecido varias escenas. Pega el enlace de la que deseas insertar.');
    }

    private upload(): void {
        const current = this.active;
        const doc = current?.frame.contentDocument;
        const file = current?.file.files?.item(0);
        const location = doc && albumLocation(doc.URL);
        if (!current || !doc || !this.album || !location || location.id !== this.album.id ||
            !sameCharacter(location.character, this.character) || !current.public.checked || !file || !isRasterFile(file) || this.before) {
            this.status('Selecciona una imagen válida y confirma que el álbum es público y pertenece a tu personaje.');
            return;
        }
        const input = albumFileInput(doc);
        if (!input) { this.status('Control de subida no reconocido. Usa el formulario de FicRol manualmente.'); return; }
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
        } catch (error) {
            console.warn('FicRol Plus could not hand the file to the native control', error);
            this.status('No se puede completar la selección automática. Sube la imagen manualmente y pega su enlace.');
        }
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
        if (this.insert?.(reference)) { this.close(); return; }
        active.existing.value = reference;
        this.status('La escena está disponible. Copia el enlace; el editor ya no está disponible o ha alcanzado su límite.');
    }
}

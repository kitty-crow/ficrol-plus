import { render2Frag } from '../../core/reactHelpers.tsx';
import { SITE_ORIGIN } from '../../core/site.ts';
import { ALBUM_NAME, directImageReference, imageReference, markedDirectImage, photoId } from '../fxp/protocol.ts';
import { bindModal } from '../fxp/theme.ts';
import { PhotoResolver } from '../fxp/photos.ts';
import { albumLink, ambiguousAlbum, albumListURL, albumLocation, activeCharacter, privateAlbum, uploadedPhotoURL,
    nativePublisher, selectOwnerOnly, ownerOnly, targetAlbum, albumSelected, nativePreview, attachmentItems,
    isRasterFile, markUploadHidden, profileHideControl, photoIds, sameCharacter } from './album.ts';
import type { AlbumLocation, NativePublisher } from './album.ts';

const STYLE = `
.fxp-dialog h2 {font-size:1.15rem;margin:0;}
.fxp-dialog fieldset {border:1px solid #8886;border-radius:8px;margin:12px 0;padding:10px;display:grid;gap:8px;}
.fxp-dialog legend {font-size:1rem;width:auto;padding:0 5px;}
.fxp-dialog label {display:grid;gap:4px;}
.fxp-dialog label.fxp-check {display:flex;align-items:flex-start;}
.fxp-dialog button {min-height:36px;margin:3px;}
.fxp-dialog input:not([type=checkbox]) {max-width:100%;width:100%;padding:5px;}
.fxp-dialog iframe {position:fixed;left:-10000px;top:0;width:900px;height:700px;pointer-events:none;}
.fxp-dialog .fxp-status {min-height:1.5em;margin:8px 0;}
.fxp-controls {display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin:4px 0;}
.fxp-controls button {font:inherit;font-size:.85em;min-height:30px;}
`;

interface Controls {
    dialog: HTMLDialogElement;
    frame: HTMLIFrameElement;
    status: HTMLElement;
    file: HTMLInputElement;
    existing: HTMLInputElement;
    upload: HTMLButtonElement;
}

function controls(fragment: DocumentFragment): Controls {
    const dialog = fragment.querySelector('dialog');
    if (!dialog) throw new Error('Missing FXP attachment dialog');
    const frame = dialog.querySelector('iframe');
    const status = dialog.querySelector<HTMLElement>('.fxp-status');
    const file = dialog.querySelector<HTMLInputElement>('[name=photo]');
    const existing = dialog.querySelector<HTMLInputElement>('[name=existing]');
    const upload = dialog.querySelector<HTMLButtonElement>('[data-action=upload]');
    if (!dialog || !frame || !status || !file || !existing || !upload) {
        throw new Error('Missing FXP attachment controls');
    }
    return { dialog, frame, status, file, existing, upload };
}

async function publiclyAvailable(url: string): Promise<boolean> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(url, { credentials:'omit', redirect:'error', referrerPolicy:'no-referrer', signal:controller.signal });
        const valid = response.ok && /^image\/(?:png|jpeg|gif|webp|avif)(?:;|$)/i.test(response.headers.get('content-type') ?? '');
        if (response.body) await response.body.cancel();
        return valid;
    } catch { return false; }
    finally { window.clearTimeout(timer); }
}

type Phase = 'idle' | 'listing' | 'check-album' | 'publisher' | 'uploaded' | 'published' | 'result-list' | 'result-album' | 'photo' | 'stopped';

export class AttachmentWizard {
    private readonly style = document.createElement('style');
    private resolver = new PhotoResolver();
    private active: Controls | null = null;
    private observer: MutationObserver | null = null;
    private releaseTheme: (() => void) | null = null;
    private character = '';
    private album: AlbumLocation | null = null;
    private phase: Phase = 'idle';
    private expectedURL = '';
    private before: Set<string> | null = null;
    private finishing = false;
    private candidateAttempt = '';
    private candidateURL = '';
    private timeout = 0;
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
                <p>La escena se guardará en tu álbum privado {ALBUM_NAME} con audiencia Solo yo y se ocultará del perfil. Cualquier persona con el enlace directo podrá ver la imagen.</p>
                <label>Imagen<input name="photo" type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" /></label>
                <button className="btn btn-primary" type="button" data-action="upload" disabled>Subir imagen</button>
                <details><summary>Usar una escena existente</summary>
                    <label>Enlace o ID de FicRol<input name="existing" placeholder={SITE_ORIGIN + '/image/123'} /></label>
                    <button className="btn btn-primary" type="button" data-action="existing">Insertar enlace</button>
                </details>
                <iframe title="Álbum de FicRol" sandbox="allow-same-origin allow-scripts allow-forms" tabIndex={-1} aria-hidden="true" />
                <p className="fxp-status" role="status" aria-live="polite" />
                <button className="btn btn-secondary" type="button" data-action="close">Cerrar</button>
            </dialog>
        );
        this.active = controls(fragment);
        this.insert = insert;
        const { dialog, frame, file, upload } = this.active;
        file.addEventListener('change', () => { const selected = file.files ? file.files.item(0) : null; upload.disabled = !selected || !isRasterFile(selected) || !!this.character; });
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
        this.candidateURL = '';
        window.clearTimeout(this.timeout);
        this.preHidden = this.hideClicked = this.hideMenuOpened = this.hidePageOpened = false;
        this.phase = 'idle';
        this.expectedURL = '';
        this.finishing = false;
        if (current) current.dialog.remove();
    }

    private status(text: string): void {
        if (this.active) this.active.status.textContent = text;
    }

    private action(action: string): void {
        switch (action) {
            case 'existing': this.insertExisting(); break;
            case 'upload': this.find(); break;
            case 'close': this.close(); break;
        }
    }

    private insertExisting(): void {
        if (!this.active || this.character || this.finishing) return;
        const id = photoId(this.active.existing.value.trim());
        if (this.candidateAttempt && id === this.candidateAttempt) { this.status('Confirma primero que la escena nueva está oculta del perfil en el panel.'); return; }
        if (!id) { this.status('Introduce un enlace válido de FicRol o un ID de escena.'); return; }
        this.resolver = new PhotoResolver();
        this.finishPhoto(id);
    }

    private find(): void {
        const current = this.active;
        const character = activeCharacter(document);
        const file = current && current.file.files ? current.file.files.item(0) : null;
        if (!current || !character || !file || !isRasterFile(file)) {
            this.status('No se pudo identificar el personaje activo o la imagen no es válida.'); return;
        }
        if (this.character || this.finishing) return;
        this.character = character;
        this.phase = 'listing';
        current.upload.disabled = true;
        current.file.disabled = true;
        current.frame.src = albumListURL(character);
        this.status('Buscando el álbum privado de tu personaje…');
        this.timeout = window.setTimeout(() => {
            if (this.active !== current) return;
            if (this.observer) this.observer.disconnect();
            this.phase = 'stopped';
            this.status('No se pudo confirmar la operación. Revisa el álbum en FicRol antes de volver a intentarlo.');
        }, 60000);
    }

    private stop(message: string): void {
        this.phase = 'stopped';
        if (this.observer) this.observer.disconnect();
        window.clearTimeout(this.timeout);
        this.status(message);
    }

    private navigate(phase: Phase, url: string): void {
        const current = this.active;
        if (!current) return;
        this.phase = phase;
        if (this.observer) this.observer.disconnect();
        current.frame.src = url;
    }

    private watchFrame(): void {
        if (this.observer) this.observer.disconnect();
        if (!this.character || this.phase === 'stopped') return;
        const doc = this.active ? this.active.frame.contentDocument : null;
        if (doc && doc.URL === 'about:blank') return;
        if (!doc || !doc.body || !doc.URL.startsWith(SITE_ORIGIN + '/')) {
            this.stop('No se puede acceder a la página de FicRol.'); return;
        }
        this.observer = new MutationObserver(() => this.inspect(doc));
        this.observer.observe(doc.body, { childList:true, subtree:true, attributes:true, characterData:true });
        this.inspect(doc);
    }

    private owns(doc: Document): boolean {
        return sameCharacter(activeCharacter(doc) ?? '', this.character) &&
            sameCharacter(activeCharacter(document) ?? '', this.character);
    }

    private inspect(doc: Document): void {
        if (!this.active || this.active.frame.contentDocument !== doc || !this.character || this.finishing || this.phase === 'stopped') return;
        if (!this.owns(doc)) { this.stop('No se pudo verificar el personaje activo. No se continuará.'); return; }
        switch (this.phase) {
            case 'listing': case 'result-list': this.inspectListing(doc); return;
            case 'check-album': case 'result-album': this.inspectAlbum(doc); return;
            case 'publisher': case 'uploaded': case 'published': this.inspectPublisher(doc); return;
            case 'photo': {
                const location = albumLocation(doc.URL);
                if (this.candidateAttempt && (photoId(doc.URL) === this.candidateAttempt || (location && this.album && location.id === this.album.id))) this.inspectHidden(doc,this.candidateAttempt);
                return;
            }
            default: return;
        }
    }

    private inspectListing(doc: Document): void {
        if (doc.URL.replace(/\/$/,'') !== albumListURL(this.character)) {
            this.stop('No se reconoció el listado de álbumes de tu personaje.'); return;
        }
        if (ambiguousAlbum(doc,this.character)) { this.stop('Hay más de un álbum FicRolPlus. No se continuará.'); return; }
        const found = albumLink(doc,this.character);
        if (this.phase === 'result-list') { this.inspectResultListing(found); return; }
        this.album = found;
        if (found) this.navigate('check-album',found.url);
        else {
            this.before = new Set();
            this.navigate('publisher',SITE_ORIGIN + '/');
        }
    }

    private inspectResultListing(found: AlbumLocation | null): void {
        if (!found || (this.album && this.album.id !== found.id)) { this.stop('No se encontró el álbum tras publicar la escena.'); return; }
        this.album = found;
        this.navigate('result-album',found.url);
    }

    private inspectAlbum(doc: Document): void {
        const location = albumLocation(doc.URL);
        if (!location || !this.album || location.id !== this.album.id || !sameCharacter(location.character,this.character)) {
            this.stop('No se reconoció el álbum de tu personaje.'); return;
        }
        if (!privateAlbum(doc)) {
            this.stop('El álbum no indica Compartido con: Solo yo. No se compartirá la imagen. Revisa su privacidad en FicRol.'); return;
        }
        if (this.phase === 'check-album') {
            this.before = photoIds(doc);
            this.navigate('publisher', SITE_ORIGIN + '/');
            return;
        }
        const before = this.before;
        if (!before) return;
        const newPhotos = Array.from(photoIds(doc)).filter(id => !before.has(id) && uploadedPhotoURL(doc,id) === this.expectedURL);
        const id = newPhotos.length === 1 ? newPhotos[0] ?? null : null;
        if (!id) { this.stop('No se pudo identificar de forma inequívoca la escena recién subida.'); return; }
        this.candidateAttempt = id;
        this.candidateURL = uploadedPhotoURL(doc,id) ?? '';
        this.phase = 'photo';
        this.inspectHidden(doc,id);
    }

    private inspectPublisher(doc: Document): void {
        const publisher = nativePublisher(doc);
        if (this.phase === 'published') { this.inspectPublished(doc,publisher); return; }
        if (doc.URL !== SITE_ORIGIN + '/' || !publisher) { this.status('Esperando el compositor de Inicio de FicRol…'); return; }
        const id = this.album ? this.album.id : null;
        if (this.phase === 'publisher') { this.startNativeUpload(publisher,id); return; }
        const preview = nativePreview(publisher);
        if (!preview) return;
        if (!ownerOnly(publisher) || !albumSelected(publisher,id) || publisher.text.value.trim()) {
            this.stop('La audiencia o el álbum cambió durante la subida. No se publicará.'); return;
        }
        if (publisher.publish.disabled || publisher.publish.getAttribute('aria-disabled') === 'true') return;
        this.expectedURL = preview;
        this.phase = 'published';
        this.status('Guardando la escena con audiencia Solo yo…');
        publisher.publish.click();
        queueMicrotask(() => { if (this.active && this.active.frame.contentDocument === doc) this.inspect(doc); });
    }

    private inspectPublished(doc: Document, publisher: NativePublisher | null): void {
        // The native publisher may reset or redirect after successful publication.
        if (doc.URL !== SITE_ORIGIN + '/' || (publisher && attachmentItems(publisher).length === 0)) {
            this.navigate('result-list',albumListURL(this.character));
        }
    }

    private startNativeUpload(publisher: NativePublisher, id: string | null): void {
        const file = this.active && this.active.file.files ? this.active.file.files.item(0) : null;
        if (!file || !isRasterFile(file) || publisher.text.value.trim() || attachmentItems(publisher).length) {
            this.stop('El compositor de FicRol no está vacío o el archivo no es válido.'); return;
        }
        if (!selectOwnerOnly(publisher) || !targetAlbum(publisher,id) || !ownerOnly(publisher)) {
            this.stop('No se pudo confirmar Solo yo y el álbum seleccionado.'); return;
        }
        const hidden = markUploadHidden(publisher.fileInput);
        if (hidden === 'failed') { this.stop('No se pudo seleccionar Ocultar del perfil.'); return; }
        this.preHidden = hidden === 'marked';
        this.phase = 'uploaded';
        this.status('Subiendo la imagen mediante el compositor de FicRol…');
        try {
            const transfer = new DataTransfer();
            transfer.items.add(file);
            publisher.fileInput.files = transfer.files;
            publisher.fileInput.dispatchEvent(new Event('input',{ bubbles:true }));
            publisher.fileInput.dispatchEvent(new Event('change',{ bubbles:true }));
        } catch { this.stop('FicRol no aceptó el archivo seleccionado.'); }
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
        this.stop('No se ha podido confirmar «Ocultar del perfil». Revisa la escena en FicRol.');
    }

    private finishPhoto(id: string): void {
        this.complete(id).catch(() => {
            this.finishing = false;
            this.stop('No se pudo completar la comprobación de la escena.');
            console.warn('FicRol Plus photo completion failed');
        });
    }

    private async complete(id: string): Promise<void> {
        if (this.finishing || !this.active) return;
        const active = this.active;
        this.finishing = true;
        this.status('Comprobando que la escena es accesible públicamente…');
        const fresh = id === this.candidateAttempt && !!this.character;
        const direct = fresh ? directImageReference(this.candidateURL) : null;
        const url = fresh ? (direct ? markedDirectImage(direct) : null) : await this.resolver.resolve(id);
        const available = url && (fresh ? await publiclyAvailable(url) : true);
        if (this.active !== active || this.phase === 'stopped') return;
        if (fresh && !sameCharacter(activeCharacter(document) ?? '',this.character)) { this.stop('El personaje activo cambió.'); return; }
        if (!available) {
            this.stop('No se pudo confirmar el acceso público sin credenciales a la imagen. No se insertará el enlace.');
            return;
        }
        const reference = direct ?? imageReference(id);
        window.clearTimeout(this.timeout);
        if (this.insert && this.insert(reference)) { this.close(); return; }
        const details = active.dialog.querySelector('details');
        if (details) details.setAttribute('open','');
        active.existing.value = reference;
        this.status('La escena está disponible. Copia el enlace; el editor ya no está disponible o ha alcanzado su límite.');
    }
}

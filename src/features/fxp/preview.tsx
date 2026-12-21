import { render2Frag } from '../../core/reactHelpers.tsx';
import { safePhotoURL } from './protocol.ts';
import { bindModal } from './theme.ts';

const STYLE = `
.fxp-attachment[aria-haspopup=dialog] {cursor:zoom-in;}
.fxp-modal.fxp-photo-preview {width:min(1100px,calc(var(--fxp-vw,100vw) - 24px));}
.fxp-photo-preview[open] {display:flex;flex-direction:column;gap:12px;overflow:hidden;}
.fxp-photo-preview .fxp-preview-head {display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto;}
.fxp-photo-preview .fxp-preview-image {display:grid;place-items:center;min-height:0;overflow:auto;overscroll-behavior:contain;flex:1 1 auto;}
.fxp-photo-preview .fxp-preview-image img {display:block;max-width:100%;max-height:calc(var(--fxp-vh,100vh) - 155px);width:auto;height:auto;object-fit:contain;border-radius:6px;}
.fxp-photo-preview .fxp-actions {margin:0;flex:0 0 auto;}
.fxp-photo-preview .fxp-actions a {display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:6px 12px;border:1px solid var(--fxp-border,#8886);border-radius:var(--fxp-control-radius,6px);color:inherit;background:var(--fxp-control-bg,Canvas);text-decoration:none;}
.fxp-photo-preview .fxp-actions a:focus-visible {outline:2px solid var(--fxp-accent,currentColor);outline-offset:2px;}
.fxp-photo-preview .fxp-status {min-height:0;margin:0;text-align:center;}
.fxp-photo-preview .fxp-status:empty {display:none;}
`;

/** Preview an already resolved, allowlisted image without navigating away from the draft. */
export class PhotoPreview {
    private readonly style = document.createElement('style');
    private dialog: HTMLDialogElement | null = null;
    private releaseTheme: (() => void) | null = null;
    private anchor: HTMLAnchorElement | null = null;
    private readonly click = (event: MouseEvent): void => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
        const anchor = event.target.closest<HTMLAnchorElement>('.fxp-rendered a.fxp-attachment[aria-haspopup=dialog]');
        const image = anchor ? anchor.querySelector('img') : null;
        const url = image ? safePhotoURL(image.src) : null;
        if (!anchor || !url || anchor.closest('.fxp-modal')) return;
        event.preventDefault();
        event.stopPropagation();
        this.open(url, anchor);
    };

    constructor() {
        this.style.textContent = STYLE;
        document.head.append(this.style);
        document.addEventListener('click',this.click,true);
    }

    dispose(): void {
        document.removeEventListener('click',this.click,true);
        this.close();
        this.style.remove();
    }

    private open(url: string, anchor: HTMLAnchorElement): void {
        this.close();
        const filename = new URL(url).pathname.split('/').at(-1) ?? 'escena';
        const fragment = render2Frag(
            <dialog className="fxp-modal fxp-photo-preview" aria-label="Vista previa de escena">
                <div className="fxp-preview-head">
                    <h2>Escena de FicRol</h2>
                    <button type="button" className="fxp-button" aria-label="Cerrar" data-close>×</button>
                </div>
                <div className="fxp-preview-image">
                    <img src={url} alt="Escena de FicRol" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                </div>
                <p className="fxp-status" role="status" aria-live="polite" />
                <div className="fxp-actions">
                    <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Ver original</a>
                    <a href={url} download={filename} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Descargar</a>
                </div>
            </dialog>
        );
        const dialog = fragment.querySelector('dialog');
        const close = fragment.querySelector<HTMLButtonElement>('[data-close]');
        const image = fragment.querySelector('img');
        const status = fragment.querySelector<HTMLElement>('.fxp-status');
        if (!dialog || !close || !image || !status) return;
        this.dialog = dialog;
        this.anchor = anchor;
        close.addEventListener('click',() => this.close());
        dialog.addEventListener('cancel',event => { event.preventDefault(); this.close(); });
        dialog.addEventListener('click',event => {
            if (event.target !== dialog) return;
            const bounds = dialog.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right ||
                event.clientY < bounds.top || event.clientY > bounds.bottom) this.close();
        });
        const failed = (): void => { status.textContent = 'No se pudo mostrar la imagen. Puedes intentar abrir el original.'; };
        image.addEventListener('error',failed,{once:true});
        document.body.append(fragment);
        this.releaseTheme = bindModal(dialog,anchor);
        dialog.showModal();
        if (image.complete && image.naturalWidth === 0) failed();
    }

    private close(): void {
        const dialog = this.dialog;
        const anchor = this.anchor;
        this.dialog = null;
        this.anchor = null;
        if (this.releaseTheme) this.releaseTheme();
        this.releaseTheme = null;
        if (dialog && dialog.open) dialog.close();
        if (dialog) dialog.remove();
        if (anchor && anchor.isConnected) anchor.focus({preventScroll:true});
    }
}

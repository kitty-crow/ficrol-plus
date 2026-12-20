/** Shared geometry and theme tokens; the native site remains the source of colours and fonts. */
export const FXP_UI_STYLE = `
.fxp-modal {
  position:fixed; box-sizing:border-box; margin:0; inset:auto; left:calc(var(--fxp-vx,0px) + var(--fxp-vw,100vw)/2);
  top:calc(var(--fxp-vy,0px) + var(--fxp-vh,100vh)/2); transform:translate(-50%,-50%);
  width:min(600px,calc(var(--fxp-vw,100vw) - 24px)); max-width:calc(var(--fxp-vw,100vw) - 24px);
  max-height:calc(var(--fxp-vh,100vh) - 24px); overflow:auto; overscroll-behavior:contain;
  padding:clamp(10px,2.5vw,20px); border:1px solid var(--fxp-border,#8886); border-radius:var(--fxp-radius,12px);
  background:var(--fxp-bg,Canvas); color:var(--fxp-fg,CanvasText); box-shadow:0 12px 40px #0005;
  font:inherit; line-height:1.4; overflow-wrap:anywhere; z-index:2147483002;
}
.fxp-modal::backdrop {background:#0007;}
.fxp-modal *, .fxp-launcher * {box-sizing:border-box; min-width:0;}
.fxp-modal h2 {font:inherit;font-weight:600;font-size:1.15rem;margin:0;}
.fxp-modal button,.fxp-launcher button {cursor:pointer;font:inherit; min-height:36px;white-space:normal;}
.fxp-modal button:focus-visible,.fxp-launcher button:focus-visible,.fxp-modal input:focus-visible,.fxp-modal select:focus-visible,.fxp-modal textarea:focus-visible {outline:2px solid var(--fxp-accent,currentColor);outline-offset:2px;}
.fxp-modal button.fxp-button,.fxp-launcher button {border:1px solid var(--fxp-border,#8886);border-radius:var(--fxp-control-radius,6px);color:var(--fxp-fg,CanvasText);background:var(--fxp-control-bg,Canvas);padding:5px 10px;}
.fxp-modal button.fxp-primary {color:var(--fxp-accent-fg,white);background:var(--fxp-accent,#5678bd);border-color:var(--fxp-accent,#5678bd);}
.fxp-modal .fxp-button:hover,.fxp-launcher button:hover {filter:brightness(.94);}
.fxp-modal .fxp-button:disabled {opacity:.55;cursor:not-allowed;}
.fxp-modal input:not([type=checkbox]),.fxp-modal select,.fxp-modal textarea {
  border:1px solid var(--fxp-border,#8886); border-radius:var(--fxp-control-radius,6px); color:inherit;
  background:var(--fxp-control-bg,Canvas); font:inherit; padding:6px; max-width:100%;
}
.fxp-modal input[type=color] {width:44px;height:36px;padding:2px;cursor:pointer;}
.fxp-modal input[type=checkbox] {accent-color:var(--fxp-accent);}
.fxp-modal .fxp-row {display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
.fxp-modal .fxp-actions {display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px;}
.fxp-modal .fxp-status {min-height:1.4em;font-size:.9em;margin:8px 0;}
.fxp-launcher {position:fixed;z-index:2147482999;display:flex;flex-wrap:wrap;gap:4px;padding:3px;border-radius:var(--fxp-radius,8px);
  border:1px solid var(--fxp-border,#8886);background:var(--fxp-bg,Canvas);color:var(--fxp-fg,CanvasText);box-shadow:0 3px 12px #0003;}
.fxp-launcher[hidden],.fxp-launcher button[hidden],.fxp-chat-tool[hidden] {display:none!important;}
.fxp-launcher .fxp-tool-icon,.fxp-chat-tool .fxp-tool-label {display:none!important;}
.x-form-tools > .fxp-chat-tool > button {
  display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;min-height:24px;min-width:24px;
  padding:2px 3px;margin:0;border:0;border-radius:4px;background:transparent;color:inherit;box-shadow:none;
  font:inherit;line-height:1;cursor:pointer;
}
.fxp-chat-tool > button:focus-visible {outline:2px solid currentColor;outline-offset:1px;}
.fxp-chat-tool [data-format] .fxp-tool-icon {font-weight:700;font-size:14px;}
.fxp-chat-tool [data-attach] .fxp-tool-icon {font-size:16px;}
.publisher-tools-tabs .fxp-publisher-button {
  width:100%;appearance:none;cursor:pointer;
}
.publisher-tools-tabs .fxp-publisher-button:focus-visible {outline:2px solid currentColor;outline-offset:1px;}
.fxp-publisher-format-icon {font-weight:700;}
.fxp-launcher button {min-height:32px;font-size:.83em;padding:3px 9px;}
@media (max-width:480px) { .fxp-modal button {min-height:40px;} }
@media (pointer:coarse) {.fxp-modal input:not([type=checkbox]),.fxp-modal select,.fxp-modal textarea {font-size:max(16px,1em);}}
`;

export function viewport(): { x: number; y: number; width: number; height: number } {
    const current = window.visualViewport;
    return { x: current ? current.offsetLeft : 0, y: current ? current.offsetTop : 0,
        width: current ? current.width : window.innerWidth, height: current ? current.height : window.innerHeight };
}
function solid(value: string): boolean {
    return value !== 'transparent' && !/^rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(value) && value !== '';
}
function background(element: Element | null): string {
    for (let node = element; node; node = node.parentElement) {
        const value = getComputedStyle(node).backgroundColor;
        if (solid(value)) return value;
    }
    return '';
}
function nativeElement(selector: string): Element | null {
    return Array.from(document.querySelectorAll(selector)).find(node => !node.closest('.fxp-modal,.fxp-launcher')) ?? null;
}
export function applyTheme(target: HTMLElement, anchor: Element | null): void {
    const body = getComputedStyle(document.body);
    const surface = (anchor ? anchor.closest('.card,.modal-content,.panel,.chat-form,.publisher') : null) ?? nativeElement('.modal-content,.card,.panel');
    const control = anchor && anchor.matches('input,textarea') ? anchor : nativeElement('.form-control, textarea, input[type=text]');
    const primary = nativeElement('.btn-primary:not([disabled]),.btn-primary');
    const old = document.body.classList.contains('night-mode');
    const msn = /(?:msn|messenger)/i.test(document.documentElement.className + ' ' + document.body.className + ' ' + (document.body.dataset.theme ?? ''));
    const base = surface ? getComputedStyle(surface) : body;
    const field = control ? getComputedStyle(control) : base;
    const accent = primary ? getComputedStyle(primary) : null;
    const bg = background(surface ?? document.body) || (old ? '#111520' : msn ? '#edf5ff' : '#fff');
    const tokens: Record<string, string> = {
        '--fxp-bg': bg, '--fxp-fg': base.color || body.color,
        '--fxp-border': solid(field.borderTopColor) ? field.borderTopColor : '#8886',
        '--fxp-control-bg': background(control) || bg,
        '--fxp-control-radius': field.borderTopLeftRadius || '6px',
        '--fxp-radius': base.borderTopLeftRadius === '0px' ? (msn ? '6px' : '12px') : base.borderTopLeftRadius || '12px',
        '--fxp-accent': accent && solid(accent.backgroundColor) ? accent.backgroundColor : msn ? '#2775ba' : '#5965ac',
        '--fxp-accent-fg': (accent ? accent.color : '') || '#fff'
    };
    for (const [key, value] of Object.entries(tokens)) target.style.setProperty(key, value);
    target.style.fontFamily = body.fontFamily;
}
export function bindModal(dialog: HTMLDialogElement, anchor: Element | null): () => void {
    const resize = (): void => {
        const v = viewport();
        for (const [key, value] of Object.entries({ vx: v.x, vy: v.y, vw: v.width, vh: v.height })) {
            dialog.style.setProperty('--fxp-' + key, value + 'px');
        }
    };
    const theme = (): void => applyTheme(dialog, anchor);
    const observer = new MutationObserver(theme);
    observer.observe(document.head, { childList:true, subtree:true, attributes:true, attributeFilter:['href','disabled','media'] });
    for (const element of [document.documentElement, document.body]) observer.observe(element, { attributes:true, attributeFilter:['class','style','data-theme','data-bs-theme'] });
    window.addEventListener('resize', resize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    if (window.visualViewport) window.visualViewport.addEventListener('scroll', resize);
    resize();
    theme();
    return () => {
        observer.disconnect();
        window.removeEventListener('resize', resize);
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', resize);
        if (window.visualViewport) window.visualViewport.removeEventListener('scroll', resize);
    };
}

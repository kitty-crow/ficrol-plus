import { render2Frag } from '../../core/reactHelpers.tsx';
import { FONTS, GRADIENT_ANGLES, removeFormatting, wrappers } from './protocol.ts';
import type { Mark, Syntax } from './protocol.ts';
import { formatName, formatNameSelection, parseNames, parseCombinedMarkup, removeNameFormatting } from './names.ts';
import { nodeView } from './render.tsx';
import { bindModal } from './theme.ts';
import { DraftHistory } from './history.ts';
import type { DraftSnapshot } from './history.ts';

const PALETTE = ['#000000','#ffffff','#808080','#d32f2f','#f57c00','#fbc02d','#388e3c','#00bfa5','#1976d2','#673ab7','#9370db','#e91e63'] as const;
const STYLE = `
.fxp-editor {width:min(560px,calc(var(--fxp-vw,100vw) - 24px));}
.fxp-editor[open] {display:flex;flex-direction:column;overflow:hidden;}
.fxp-editor .fxp-editor-body {min-height:0;overflow:auto;overscroll-behavior:contain;flex:1 1 auto;padding:0 2px 6px;}
.fxp-editor .fxp-actions {flex:0 0 auto;padding-top:8px;margin-top:3px;border-top:1px solid var(--fxp-border);}
.fxp-editor .fxp-status:empty {display:none;}
.fxp-editor details.fxp-advanced {border:1px solid var(--fxp-border);border-radius:var(--fxp-control-radius);padding:6px;margin:6px 0;}
.fxp-editor details.fxp-advanced summary {cursor:pointer;font-weight:600;}
.fxp-editor .fxp-editor-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr));gap:12px;margin-top:10px;}
.fxp-editor .fxp-editor-grid > label {display:grid;grid-template-rows:auto minmax(40px,1fr) auto;gap:6px;align-items:stretch;margin:0;}
.fxp-editor .fxp-editor-grid .fxp-value {display:flex;gap:6px;align-items:stretch;min-width:0;}
.fxp-editor .fxp-editor-grid .fxp-gradient-values {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}
.fxp-editor .fxp-gradient-values select {grid-column:1/-1;}
.fxp-editor .fxp-editor-grid input[type=color] {flex:1 1 0;width:100%;min-width:0;height:40px;}
.fxp-editor .fxp-editor-grid select {width:100%;height:40px;}
.fxp-editor .fxp-editor-grid button {width:100%;min-height:40px;margin:0;}
.fxp-editor label {display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.9em;}
.fxp-editor .fxp-field {display:grid;gap:4px;margin:9px 0;}
.fxp-editor .fxp-draft {width:100%; min-height:58px;max-height:30vh;resize:vertical;white-space:pre-wrap;}
.fxp-editor .fxp-preview {min-height:36px;padding:8px;border:1px solid var(--fxp-border);border-radius:var(--fxp-control-radius);white-space:pre-wrap;overflow-wrap:anywhere;background:var(--fxp-control-bg);}
.fxp-editor .fxp-preview .fxp-attachment {display:inline!important;}
.fxp-editor .fxp-mark-controls {margin:8px 0;}
.fxp-editor .fxp-mark-controls button {min-width:36px;}
.fxp-editor .fxp-palette {display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;}
.fxp-editor .fxp-palette button {width:27px;height:27px;min-height:27px;padding:0;border:1px solid var(--fxp-border);border-radius:4px;}
@media (pointer:coarse) {.fxp-editor .fxp-palette button {width:34px;height:34px;min-height:34px;}}
`;
interface Draft {
    nickname: boolean;
    text: string;
    whole: string;
    anchor: HTMLElement;
    apply: (text: string, whole: boolean) => boolean;
}
interface Modal {
    dialog: HTMLDialogElement;
    draft: HTMLTextAreaElement;
    preview: HTMLElement;
    syntax: HTMLSelectElement;
    status: HTMLElement;
    release: () => void;
    history: DraftHistory;
}
function setPaletteColour(modal: Modal, colour: string): void {
    const input = modal.dialog.querySelector<HTMLInputElement>('[name=colour]');
    if (input) input.value = colour;
}

export class FormatEditor {
    private readonly style = document.createElement('style');
    private modal: Modal | null = null;
    private scopeWhole = false;
    private source: Draft | null = null;
    private preferred: Syntax = 'bb';

    constructor() {
        this.style.textContent = STYLE;
        document.head.append(this.style);
    }
    open(source: Draft): void {
        this.close();
        this.source = source;
        this.scopeWhole = false;
        const fragment = render2Frag(
            <dialog className="fxp-modal fxp-editor" aria-label="Editor de formato FicRol Plus">
                <h2>Formato FicRol Plus</h2>
                <div className="fxp-editor-body">
                <label className="fxp-field">Texto y formato
                    <textarea className="fxp-draft" aria-label="Texto y formato" rows={2} spellCheck={false} defaultValue={source.text}/>
                </label>
                <div className="fxp-field"><span>Vista previa</span><div className="fxp-preview" aria-live="polite" /></div>
                <div className="fxp-row fxp-mark-controls" role="group" aria-label="Estilo de texto">
                    <button className="fxp-button" type="button" data-mark="b" aria-label="Negrita"><b>B</b></button>
                    <button className="fxp-button" type="button" data-mark="i" aria-label="Cursiva"><i>I</i></button>
                    <button className="fxp-button" type="button" data-mark="u" aria-label="Subrayado"><u>U</u></button>
                    <button className="fxp-button" type="button" data-mark="s" aria-label="Tachado"><s>S</s></button>
                    <button className="fxp-button" type="button" data-mark="sup" aria-label="Superíndice">X<sup>2</sup></button>
                    <button className="fxp-button" type="button" data-mark="sub" aria-label="Subíndice">X<sub>2</sub></button>
                    {!source.nickname && <button className="fxp-button" type="button" data-mark="spoiler">Spoiler</button>}
                </div>
                <div className="fxp-palette" role="group" aria-label="Paleta de colores">
                    {PALETTE.map(colour => <button key={colour} type="button" className="fxp-button" data-colour={colour} aria-label={'Color ' + colour} title={colour} style={{ backgroundColor:colour }} />)}
                </div>
                <div className="fxp-row">
                    <label>Sintaxis <select name="syntax" aria-label="Sintaxis" defaultValue={source.nickname ? "name" : this.preferred}>{!source.nickname && <><option value="bb">FXP [b]</option><option value="xml">HTML/XML &lt;b&gt;</option></>}<option value="name">FXN ¤1B¤</option></select></label>
                    <button className="fxp-button" type="button" data-action="whole">Todo el campo</button>
                    <button className="fxp-button" type="button" data-action="clear">Quitar formato</button>
                </div>
                <details className="fxp-advanced"><summary>Más opciones de formato</summary>
                <div className="fxp-editor-grid">
                    <label><span>Color</span><span className="fxp-value"><input type="color" name="colour" aria-label="Color de texto" defaultValue="#9370db"/></span>
                        <button className="fxp-button" type="button" data-mark="color">Aplicar</button></label>
                    <label><span>Fondo</span><span className="fxp-value"><input type="color" name="highlight" aria-label="Color de fondo" defaultValue="#fff176"/></span>
                        <button className="fxp-button" type="button" data-mark="highlight">Aplicar</button></label>
                    <label><span>Degradado de texto</span><span className="fxp-value"><input type="color" name="gradient1" aria-label="Primer color" defaultValue="#9370db"/>
                        <input type="color" name="gradient2" aria-label="Segundo color" defaultValue="#00bfa5"/></span>
                        <button className="fxp-button" type="button" data-mark="gradient">Aplicar</button></label>
                    <label><span>Fondo degradado</span><span className="fxp-value fxp-gradient-values"><input type="color" name="bggradient1" aria-label="Primer color de fondo" defaultValue="#9370db"/>
                        <input type="color" name="bggradient2" aria-label="Segundo color de fondo" defaultValue="#00bfa5"/>
                        <select name="bgdirection" aria-label="Dirección del degradado de fondo" defaultValue="90">{GRADIENT_ANGLES.map(angle => <option key={angle} value={angle}>{angle}°</option>)}</select></span>
                        <button className="fxp-button" type="button" data-mark="bggradient" aria-label="Aplicar fondo degradado">Aplicar</button></label>
                    <label><span>Fuente</span><span className="fxp-value"><select name="font" aria-label="Fuente">{FONTS.map(font => <option key={font} value={font}>{font}</option>)}</select></span>
                        <button className="fxp-button" type="button" data-mark="font">Aplicar</button></label>
                    <label><span>Tamaño</span><span className="fxp-value"><select name="size" aria-label="Tamaño">{[10,12,14,16,18,20,24,28,32].map(size => <option key={size} value={size}>{size} px</option>)}</select></span>
                        <button className="fxp-button" type="button" data-mark="size">Aplicar</button></label>
                </div>
                </details>
                </div>
                <p className="fxp-status" role="status" aria-live="polite" />
                <div className="fxp-actions">
                    <button className="fxp-button" type="button" data-action="cancel">Cancelar</button>
                    <button className="fxp-button fxp-primary" type="button" data-action="apply">Aplicar al campo</button>
                </div>
            </dialog>
        );
        const dialog = fragment.querySelector('dialog');
        const draft = fragment.querySelector('textarea');
        const preview = fragment.querySelector<HTMLElement>('.fxp-preview');
        const syntax = fragment.querySelector<HTMLSelectElement>('[name=syntax]');
        const status = fragment.querySelector<HTMLElement>('.fxp-status');
        if (!dialog || !draft || !preview || !syntax || !status) return;
        document.body.append(fragment);
        this.modal = { dialog, draft, preview, syntax, status, release: bindModal(dialog, source.anchor),
            history: new DraftHistory({ text: draft.value, start: 0, end: draft.value.length, whole: false }) };
        dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); });
        dialog.addEventListener('close', () => { if (this.modal !== null && this.modal.dialog === dialog) this.close(); });
        dialog.addEventListener('click', event => this.click(event));
        draft.addEventListener('beforeinput', event => this.beforeInput(event));
        draft.addEventListener('input', () => this.changed());
        window.addEventListener('keydown', this.keydown, true);
        syntax.addEventListener('change', () => { if (syntax.value !== 'name') this.preferred = syntax.value === 'xml' ? 'xml' : 'bb'; });
        dialog.showModal();
        draft.focus({ preventScroll:true });
        draft.setSelectionRange(0, draft.value.length);
        this.update();
    }
    dispose(): void { this.close(); this.style.remove(); }
    private close(): void {
        const previous = this.modal;
        const anchor = this.source ? this.source.anchor : null;
        this.modal = null;
        this.source = null;
        window.removeEventListener('keydown', this.keydown, true);
        if (previous) previous.release();
        if (previous && previous.dialog.open) previous.dialog.close();
        if (previous) previous.dialog.remove();
        if (anchor && anchor.isConnected) anchor.focus({ preventScroll:true });
    }
    private snapshot(draft: HTMLTextAreaElement): DraftSnapshot {
        return { text: draft.value, start: draft.selectionStart, end: draft.selectionEnd, whole: this.scopeWhole };
    }
    private changed(): void {
        const modal = this.modal;
        if (!modal) return;
        modal.history.record(this.snapshot(modal.draft));
        this.update();
    }
    private restore(redo: boolean): void {
        const modal = this.modal;
        if (!modal) return;
        const snapshot = this.snapshot(modal.draft);
        const next = redo ? modal.history.redo(snapshot) : modal.history.undo(snapshot);
        if (!next) return;
        this.scopeWhole = next.whole;
        modal.draft.value = next.text;
        modal.draft.focus({ preventScroll:true });
        modal.draft.setSelectionRange(next.start, next.end);
        modal.status.textContent = next.whole ? 'Editando todo el campo.' : '';
        this.update();
    }
    private beforeInput(event: InputEvent): void {
        const modal = this.modal;
        if (!modal) return;
        if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
            event.preventDefault();
            event.stopPropagation();
            this.restore(event.inputType === 'historyRedo');
            return;
        }
        modal.history.capture(this.snapshot(modal.draft));
    }
    private readonly keydown = (event: KeyboardEvent): void => {
        const modal = this.modal;
        if (!modal || !modal.dialog.open || !(event.target instanceof Node) || !modal.dialog.contains(event.target) ||
            event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.restore(event.shiftKey);
    };
    private update(): void {
        const modal = this.modal;
        if (!modal) return;
        const display = (this.source !== null && this.source.nickname) ? parseNames(modal.draft.value) : parseCombinedMarkup(modal.draft.value,true,true);
        modal.preview.replaceChildren(render2Frag(<>{display.nodes.map(nodeView)}</>));
    }
    private value(name: string): string {
        if (!this.modal) return '';
        const input = this.modal.dialog.querySelector<HTMLInputElement | HTMLSelectElement>('[name="' + name + '"]');
        return input ? input.value : '';
    }
    private markValue(mark: Mark): string {
        switch (mark) {
            case 'color': return this.value('colour');
            case 'highlight': case 'font': case 'size': return this.value(mark);
            case 'gradient': return this.value('gradient1') + ',' + this.value('gradient2');
            case 'bggradient': return [this.value('bggradient1'), this.value('bggradient2'), this.value('bgdirection')].join(',');
            default: return '';
        }
    }
    private edit(transform: (text: string) => string): void {
        if (!this.modal) return;
        const draft = this.modal.draft;
        this.modal.history.capture(this.snapshot(draft));
        const all = (this.source !== null && this.source.nickname) || draft.selectionStart === draft.selectionEnd;
        const start = all ? 0 : draft.selectionStart;
        const end = all ? draft.value.length : draft.selectionEnd;
        const value = transform(draft.value.slice(start, end));
        draft.setRangeText(value, start, end, 'select');
        draft.focus({ preventScroll:true });
        this.changed();
    }
    private applyMark(mark: Mark, value: string): void {
        const modal = this.modal;
        if (!modal) return;
        if ((this.source !== null && this.source.nickname)) { this.edit(text => formatName(text, mark, value)); return; }
        if (modal.syntax.value === 'name' && mark === 'spoiler') {
            modal.status.textContent = 'FXN no admite spoilers.'; return;
        }
        if (modal.syntax.value === 'name') { this.edit(text => formatNameSelection(text,mark,value)); return; }
        const [open, close] = wrappers(mark, value, modal.syntax.value === 'xml' ? 'xml' : 'bb');
        if (!open) return;
        this.edit(text => text.startsWith(open) && text.endsWith(close) ? text.slice(open.length, -close.length) : open + text + close);
    }
    private click(event: MouseEvent): void {
        if (!event.isTrusted || !(event.target instanceof Element) || !this.modal) return;
        const button = event.target.closest('button');
        if (!button) return;
        const colour = button.getAttribute('data-colour');
        if (colour && PALETTE.some(value => value === colour)) {
            setPaletteColour(this.modal, colour);
            this.applyMark('color', colour);
            return;
        }
        const mark = button.getAttribute('data-mark');
        if (mark && ['b','i','u','s','sup','sub','color','highlight','gradient','bggradient','font','size','spoiler'].includes(mark)) {
            const typed = mark as Mark;
            this.applyMark(typed, this.markValue(typed));
            return;
        }
        switch (button.getAttribute('data-action')) {
            case 'cancel': this.close(); return;
            case 'clear': this.edit(text => removeNameFormatting(removeFormatting(text))); return;
            case 'whole':
                if (!this.source) return;
                this.modal.history.capture(this.snapshot(this.modal.draft));
                this.scopeWhole = true;
                this.modal.draft.value = this.source.whole;
                this.modal.draft.focus({ preventScroll:true });
                this.modal.draft.select();
                this.changed();
                this.modal.status.textContent = 'Editando todo el campo.';
                return;
            case 'apply':
                if (!this.source) return;
                if (this.source.nickname && /[<>\[\]]/.test(this.modal.draft.value)) { this.modal.status.textContent = 'Los nombres solo admiten formato FXN.'; return; }
                if (this.source.apply(this.modal.draft.value, this.scopeWhole)) this.close();
                else this.modal.status.textContent = 'El campo cambió o el texto supera su límite. No se ha modificado.';
                return;
        }
    }
}

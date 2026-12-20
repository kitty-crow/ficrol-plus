import { render2Frag } from '../../core/reactHelpers.tsx';
import { FormatEditor } from '../fxp/editor.tsx';
import { applyTheme, FXP_UI_STYLE, viewport } from '../fxp/theme.ts';
import { AttachmentWizard } from './wizard.tsx';

const ATTACHMENTS = '.chat-form,.comment-form,.js_comment-form,.publisher,.js_publisher,.js_comment-textarea,.js_post-textarea';
const OWN = '.fxp-modal,.fxp-launcher,.fxp-controls';
type Editor = HTMLInputElement | HTMLTextAreaElement | HTMLElement;
interface Snapshot {
    editor: Editor;
    text: string;
    whole: string;
    start: number;
    end: number;
    range: Range | null;
    originalHTML: string;
}
function textInput(editor: Editor): editor is HTMLInputElement | HTMLTextAreaElement {
    return editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement;
}
function eligibleTextInput(editor: HTMLInputElement | HTMLTextAreaElement): boolean {
    if (editor.disabled || editor.readOnly || editor.matches(':disabled')) return false;
    if (editor instanceof HTMLInputElement && !['text','search'].includes(editor.type)) return false;
    const identity = [editor.name, editor.id, editor.autocomplete].join(' ');
    if (/password|passwd|passcode|otp|one-time-code|credit.card|cc-|secret|token/i.test(identity)) return false;
    return !editor.form || editor.form.querySelector('input[type=password]') === null;
}
export function eligibleEditor(target: Element | null): Editor | null {
    if (!target || target.closest(OWN)) return null;
    const editor = target.closest<HTMLElement>('textarea,input,[contenteditable]');
    if (!editor || editor.closest('[inert],[hidden],[aria-disabled=true]') || editor.getClientRects().length === 0) return null;
    if (textInput(editor)) return eligibleTextInput(editor) ? editor : null;
    if (editor.isContentEditable && !editor.closest('form:has(input[type=password])')) return editor;
    return null;
}
function snapshot(editor: Editor): Snapshot {
    if (textInput(editor)) {
        const start = editor.selectionStart ?? editor.value.length;
        const end = editor.selectionEnd ?? start;
        return { editor, start, end, whole: editor.value, text: editor.value.slice(start, end), range:null, originalHTML:'' };
    }
    const selection = document.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    const inside = range && editor.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
    return { editor, start:0, end:0, text:inside && selection ? selection.toString() : '', whole:editor.innerText, range:inside, originalHTML:editor.innerHTML };
}
function notify(editor: Editor): void {
    editor.dispatchEvent(new Event('input', { bubbles:true }));
    editor.dispatchEvent(new Event('change', { bubbles:true }));
}
function replaceInput(editor: HTMLInputElement | HTMLTextAreaElement, snapshot: Snapshot, value: string, whole: boolean, attachment: boolean): boolean {
    if (editor.value !== snapshot.whole) return false;
    const from = whole ? 0 : attachment ? snapshot.end : snapshot.start;
    const to = whole ? editor.value.length : snapshot.end;
    if (editor instanceof HTMLInputElement && /[\r\n]/.test(value)) return false;
    if (editor.maxLength >= 0 && editor.value.length - (to - from) + value.length > editor.maxLength) return false;
    editor.focus({ preventScroll:true });
    editor.setRangeText(value, from, to, attachment ? 'end' : 'select');
    notify(editor);
    return true;
}
function replace(snapshot: Snapshot, value: string, whole: boolean, attachment: boolean): boolean {
    const { editor } = snapshot;
    if (!editor.isConnected || eligibleEditor(editor) !== editor) return false;
    if (textInput(editor)) return replaceInput(editor, snapshot, value, whole, attachment);
    if (editor.innerHTML !== snapshot.originalHTML) return false;
    const range = snapshot.range ? snapshot.range.cloneRange() : document.createRange();
    if (whole || !snapshot.range) range.selectNodeContents(editor);
    if (!whole && !snapshot.range) range.collapse(false);
    if (!editor.contains(range.commonAncestorContainer)) return false;
    if (attachment) range.collapse(false);
    const fragment = document.createDocumentFragment();
    for (const [index, line] of value.split('\n').entries()) {
        if (index) fragment.append(document.createElement('br'));
        fragment.append(document.createTextNode(line));
    }
    const first = fragment.firstChild;
    const last = fragment.lastChild;
    if (!first || !last) return false;
    range.deleteContents();
    range.insertNode(fragment);
    range.setStartBefore(first);
    range.setEndAfter(last);
    if (attachment) range.collapse(false);
    editor.focus({ preventScroll:true });
    const selection = document.getSelection();
    if (selection) selection.removeAllRanges();
    if (selection) selection.addRange(range);
    notify(editor);
    return true;
}

export class FxpComposer {
    private readonly style = document.createElement('style');
    private readonly wizard = new AttachmentWizard();
    private readonly formatter = new FormatEditor();
    private readonly launcher: HTMLElement;
    private readonly attach: HTMLButtonElement;
    private editor: Editor | null = null;
    private saved: Snapshot | null = null;
    private frame = 0;
    private readonly observer = new MutationObserver(() => this.schedule());
    private readonly focus = (event: FocusEvent): void => this.onFocus(event);
    private readonly blur = (): void => this.schedule();
    private readonly key = (event: KeyboardEvent): void => {
        if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'f' && eligibleEditor(document.activeElement)) {
            event.preventDefault();
            this.openFormat();
        }
    };
    constructor() {
        this.style.textContent = FXP_UI_STYLE;
        document.head.append(this.style);
        const fragment = render2Frag(
            <div className="fxp-launcher" role="group" aria-label="FicRol Plus" hidden>
                <button type="button" className="btn btn-sm" data-format="true" aria-keyshortcuts="Alt+Shift+F">Formato Aa</button>
                <button type="button" className="btn btn-sm" data-attach="true">Adjuntar escena</button>
            </div>
        );
        const launcher = fragment.querySelector<HTMLElement>('.fxp-launcher');
        const attach = fragment.querySelector<HTMLButtonElement>('[data-attach]');
        if (!launcher || !attach) throw new Error('Missing FXP launcher');
        this.launcher = launcher;
        this.attach = attach;
        this.launcher.addEventListener('pointerdown', event => {
            if (this.editor) this.saved = snapshot(this.editor);
            event.preventDefault();
        });
        this.launcher.addEventListener('click', event => {
            if (!event.isTrusted || !(event.target instanceof Element)) return;
            if (event.target.closest('[data-format]')) this.openFormat();
            if (event.target.closest('[data-attach]')) this.openAttachment();
        });
        document.body.append(fragment);
        document.addEventListener('focusin', this.focus);
        document.addEventListener('focusout', this.blur);
        document.addEventListener('keydown', this.key);
        window.addEventListener('resize', this.blur);
        window.addEventListener('scroll', this.blur, true);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', this.blur);
        if (window.visualViewport) window.visualViewport.addEventListener('scroll', this.blur);
        this.observer.observe(document.body, { childList:true, subtree:true, attributes:true, attributeFilter:['class','data-theme','data-bs-theme','disabled','readonly'] });
        this.schedule();
    }
    dispose(): void {
        cancelAnimationFrame(this.frame);
        this.observer.disconnect();
        this.formatter.dispose();
        this.wizard.dispose();
        this.style.remove();
        this.launcher.remove();
        document.removeEventListener('focusin', this.focus);
        document.removeEventListener('focusout', this.blur);
        document.removeEventListener('keydown', this.key);
        window.removeEventListener('resize', this.blur);
        window.removeEventListener('scroll', this.blur, true);
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', this.blur);
        if (window.visualViewport) window.visualViewport.removeEventListener('scroll', this.blur);
    }
    private onFocus(event: FocusEvent): void {
        const target = event.target instanceof Element ? event.target : null;
        const editor = eligibleEditor(target);
        if (editor) {
            this.editor = editor;
            this.saved = null;
        }
        this.schedule();
    }
    private schedule(): void {
        if (!this.frame) this.frame = requestAnimationFrame(() => this.reconcile());
    }
    private reconcile(): void {
        this.frame = 0;
        const active = eligibleEditor(document.activeElement);
        if (active) this.editor = active;
        const editor = this.editor;
        if (!editor || !editor.isConnected || eligibleEditor(editor) !== editor ||
            (!active && !this.launcher.contains(document.activeElement))) {
            this.launcher.hidden = true;
            return;
        }
        const rect = editor.getBoundingClientRect();
        const v = viewport();
        if (rect.bottom <= v.y || rect.top >= v.y + v.height) { this.launcher.hidden = true; return; }
        this.attach.hidden = !editor.closest(ATTACHMENTS);
        this.launcher.style.maxWidth = Math.max(100, v.width - 16) + 'px';
        this.launcher.hidden = false;
        applyTheme(this.launcher, editor);
        const { width, height } = this.launcher.getBoundingClientRect();
        const x = Math.max(v.x + 8, Math.min(rect.right - width, v.x + v.width - width - 8));
        const above = rect.top - height - 5;
        const below = rect.bottom + 5;
        const y = above >= v.y + 8 ? above : Math.max(v.y + 8, Math.min(below, v.y + v.height - height - 8));
        this.launcher.style.left = x + 'px';
        this.launcher.style.top = y + 'px';
    }
    private capture(): Snapshot | null {
        const editor = this.editor;
        if (!editor || !editor.isConnected) return null;
        const captured = document.activeElement === editor ? snapshot(editor) : this.saved ?? snapshot(editor);
        this.saved = null;
        this.launcher.hidden = true;
        return captured;
    }
    private openFormat(): void {
        const captured = this.capture();
        if (!captured) return;
        const defaultWhole = captured.editor instanceof HTMLInputElement && captured.start === captured.end;
        this.formatter.open({ text:defaultWhole ? captured.whole : captured.text, whole:captured.whole,
            anchor:captured.editor, apply:(value, whole) => replace(captured, value, whole || defaultWhole, false) });
    }
    private openAttachment(): void {
        const captured = this.capture();
        if (!captured || !captured.editor.closest(ATTACHMENTS)) return;
        this.wizard.open(reference => replace(captured, ' ' + reference + ' ', false, true), captured.editor);
    }
}

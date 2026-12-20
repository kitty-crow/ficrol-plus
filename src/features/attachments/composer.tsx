import { render2Frag } from '../../core/reactHelpers.tsx';
import { AttachmentWizard } from './wizard.tsx';

// Restrict controls to known content-composer families, not login or generic text fields.
const EDITORS = [
    '.chat-form textarea', '.chat-form [contenteditable="true"]',
    '.comment-form textarea', '.comment-form [contenteditable="true"]',
    'textarea.js_comment-textarea', '[contenteditable="true"].js_comment-textarea',
    '.js_comment-form textarea', '.js_comment-form [contenteditable="true"]',
    '.publisher textarea', '.publisher [contenteditable="true"]',
    '.js_publisher textarea', '.js_publisher [contenteditable="true"]',
    'textarea.js_post-textarea', '[contenteditable="true"].js_post-textarea'
].join(', ');
type Editor = HTMLTextAreaElement | HTMLElement;

interface TextSelection {
    editor: HTMLTextAreaElement;
    start: number;
    end: number;
    original: string;
}

interface RichSelection {
    editor: HTMLElement;
    range: Range | null;
}

type SelectionSnapshot = { kind: 'text'; selection: TextSelection } | { kind: 'rich'; selection: RichSelection };

function snapshot(editor: Editor): SelectionSnapshot {
    if (editor instanceof HTMLTextAreaElement) {
        return { kind: 'text', selection: { editor, start: editor.selectionStart, end: editor.selectionEnd, original: editor.value } };
    }
    const selection = document.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    return { kind: 'rich', selection: { editor, range: range && editor.contains(range.commonAncestorContainer) ? range.cloneRange() : null } };
}

function notify(editor: Editor): void {
    editor.dispatchEvent(new Event('input', { bubbles: true }));
}

function insertText(selection: TextSelection, prefix: string, suffix: string): boolean {
    const { editor, original, start, end } = selection;
    if (!editor.isConnected) return false;
    const unchanged = editor.value === original;
    const from = unchanged ? start : editor.value.length;
    const to = unchanged ? end : editor.value.length;
    const selected = editor.value.slice(from, to);
    const value = prefix + selected + suffix;
    if (editor.maxLength >= 0 && editor.value.length - (to - from) + value.length > editor.maxLength) {
        editor.focus();
        editor.reportValidity();
        return false;
    }
    editor.focus();
    editor.setRangeText(value, from, to, 'end');
    if (!selected && suffix) editor.setSelectionRange(from + prefix.length, from + prefix.length);
    notify(editor);
    return true;
}

function insertRich(selection: RichSelection, prefix: string, suffix: string): boolean {
    const { editor } = selection;
    if (!editor.isConnected) return false;
    const selected = selection.range && editor.contains(selection.range.commonAncestorContainer) ? selection.range : null;
    const range = selected ?? document.createRange();
    if (!selected) {
        range.selectNodeContents(editor);
        range.collapse(false);
    }
    const text = document.createTextNode(prefix + range.toString() + suffix);
    range.deleteContents();
    range.insertNode(text);
    range.setStart(text, text.length - suffix.length);
    range.collapse(true);
    editor.focus();
    const current = document.getSelection();
    current?.removeAllRanges();
    current?.addRange(range);
    notify(editor);
    return true;
}

function insert(snapshot: SelectionSnapshot, prefix: string, suffix = ''): boolean {
    return snapshot.kind === 'text' ? insertText(snapshot.selection, prefix, suffix) : insertRich(snapshot.selection, prefix, suffix);
}

function selectionForAttachment(value: SelectionSnapshot): SelectionSnapshot {
    if (value.kind === 'text') return { kind: 'text', selection: { ...value.selection, start: value.selection.end } };
    const range = value.selection.range?.cloneRange() ?? null;
    range?.collapse(false);
    return { kind: 'rich', selection: { ...value.selection, range } };
}

export class FxpComposer {
    private readonly wizard = new AttachmentWizard();
    private readonly mounted = new Map<Editor, HTMLElement>();
    private frame = 0;
    private readonly observer = new MutationObserver(() => this.schedule());

    constructor() {
        this.reconcile();
        this.observer.observe(document.body, { childList: true, subtree: true });
    }

    dispose(): void {
        cancelAnimationFrame(this.frame);
        this.observer.disconnect();
        this.wizard.dispose();
        for (const toolbar of this.mounted.values()) toolbar.remove();
        this.mounted.clear();
    }

    private schedule(): void {
        if (!this.frame) this.frame = requestAnimationFrame(() => this.reconcile());
    }

    private reconcile(): void {
        this.frame = 0;
        for (const [editor, toolbar] of this.mounted) {
            if (editor.isConnected && toolbar.isConnected) continue;
            toolbar.remove();
            this.mounted.delete(editor);
        }
        for (const editor of document.querySelectorAll<HTMLElement>(EDITORS)) {
            if (!editor.matches('textarea,[contenteditable="true"]') || this.mounted.has(editor) || editor.closest('.fxp-dialog')) continue;
            this.mount(editor);
        }
    }

    private mount(editor: Editor): void {
        const fragment = render2Frag(
            <div className="fxp-controls" role="group" aria-label="Formato FicRol Plus">
                <button type="button" className="btn btn-sm btn-secondary" data-mark="b" aria-label="Negrita"><strong>B</strong></button>
                <button type="button" className="btn btn-sm btn-secondary" data-mark="i" aria-label="Cursiva"><em>I</em></button>
                <button type="button" className="btn btn-sm btn-secondary" data-mark="u" aria-label="Subrayado"><u>U</u></button>
                <label>Color <input type="color" value="#9370db" aria-label="Color FXP" /></label>
                <button type="button" className="btn btn-sm btn-secondary" data-mark="color">Aplicar color</button>
                <button type="button" className="btn btn-sm btn-secondary" data-attach="true">Adjuntar escena</button>
            </div>
        );
        const toolbar = fragment.querySelector<HTMLElement>('.fxp-controls');
        if (!toolbar) return;
        let selection = snapshot(editor);
        editor.addEventListener('focusout', () => { selection = snapshot(editor); });
        toolbar.addEventListener('pointerdown', () => {
            if (document.activeElement === editor) selection = snapshot(editor);
        });
        toolbar.addEventListener('click', event => {
            if (!event.isTrusted || !(event.target instanceof Element)) return;
            const button = event.target.closest('button');
            if (!button) return;
            if (button.dataset.attach) {
                const captured = selectionForAttachment(selection);
                this.wizard.open(reference => insert(captured, ' ' + reference + ' '));
                return;
            }
            const mark = button.dataset.mark;
            if (mark === 'b' || mark === 'i' || mark === 'u') insert(selection, '[' + mark + ']', '[/' + mark + ']');
            else if (mark === 'color') {
                const color = toolbar.querySelector<HTMLInputElement>('input[type=color]')?.value ?? '#9370db';
                if (/^#[0-9a-f]{6}$/i.test(color)) insert(selection, '[color=' + color + ']', '[/color]');
            }
            selection = snapshot(editor);
        });
        editor.after(toolbar);
        this.mounted.set(editor, toolbar);
    }
}

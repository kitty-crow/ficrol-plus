import { render2Frag } from '../../core/reactHelpers.tsx';
import { PUBLICATION_FORMATTING, isNicknameEditor } from '../fxp/scope.ts';
import { FormatEditor } from '../fxp/editor.tsx';
import { applyTheme, FXP_UI_STYLE, viewport } from '../fxp/theme.ts';
import { AttachmentWizard } from './wizard.tsx';
import { PublisherTools } from './publisher.tsx';

const ATTACHMENTS = '.chat-form,.comment-form,.js_comment-form,.publisher,.js_publisher,.js_comment-textarea,.js_post-textarea';
const OWN = '.fxp-modal,.fxp-launcher,.fxp-controls,.fxp-chat-tool,.fxp-publisher-tool';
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
/** Find the native chat toolbar inside this editor's own composer, never a different chat. */
function parentComposer(composer: Element): Element | null {
    const parent = composer.parentElement;
    return parent ? parent.closest('.x-form,.chat-form') : null;
}
function chatToolbar(editor: Editor): HTMLUListElement | null {
    for (let composer = editor.closest('.x-form,.chat-form'); composer; composer = parentComposer(composer)) {
        const tools = Array.from(composer.querySelectorAll<HTMLUListElement>('ul.x-form-tools'))
            .filter(list => list.querySelector(':scope > .js_emoji-menu-toggle') && list.querySelector(':scope > .js_post-message'));
        if (tools.length === 1) return tools[0] ?? null;
        if (tools.length > 1) return null;
    }
    return null;
}
function canFormat(editor: Editor): boolean {
    if (PUBLICATION_FORMATTING) return true;
    if (isNicknameEditor(editor)) return true;
    if (editor.closest('.publisher,.js_publisher,.comment-form,.js_comment-form')) return false;
    return !(editor instanceof HTMLInputElement) && (editor.closest('.chat-form') !== null || chatToolbar(editor) !== null);
}
function canAttach(editor: Editor): boolean {
    return !(editor instanceof HTMLInputElement) && (editor.closest(ATTACHMENTS) !== null || chatToolbar(editor) !== null);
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
    if (!editor.isConnected || eligibleEditor(editor) !== editor || !(attachment ? canAttach(editor) : canFormat(editor))) return false;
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
    private readonly publishers = new PublisherTools((editor, action) => this.openPublisher(editor, action));
    private readonly launcher: HTMLElement;
    private readonly format: HTMLButtonElement;
    private readonly attach: HTMLButtonElement;
    private readonly formatItem: HTMLLIElement;
    private readonly attachItem: HTMLLIElement;
    private editor: Editor | null = null;
    private saved: Snapshot | null = null;
    private frame = 0;
    private readonly observer = new MutationObserver(() => this.schedule());
    private readonly focus = (event: FocusEvent): void => this.onFocus(event);
    private readonly blur = (): void => this.schedule();
    private readonly key = (event: KeyboardEvent): void => {
        const editor = eligibleEditor(document.activeElement);
        if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'f' && editor && canFormat(editor)) {
            this.editor = editor;
            this.saved = null;
            event.preventDefault();
            this.openFormat();
        }
    };
    constructor() {
        this.style.textContent = FXP_UI_STYLE;
        document.head.append(this.style);
        const fragment = render2Frag(
            <>
                <div className="fxp-launcher" role="group" aria-label="FicRol Plus" hidden>
                    <button type="button" className="btn btn-sm" data-format="true" aria-label="Formato Aa" title="Formato Aa" aria-keyshortcuts="Alt+Shift+F">
                        <span className="fxp-tool-label">Formato Aa</span><span className="fxp-tool-icon" aria-hidden="true">Aa</span>
                    </button>
                    <button type="button" className="btn btn-sm" data-attach="true" aria-label="Adjuntar escena" title="Adjuntar escena">
                        <span className="fxp-tool-label">Adjuntar escena</span><i className="fa fa-paperclip fxp-tool-icon" aria-hidden="true" />
                    </button>
                </div>
                <li className="fxp-chat-tool" data-fxp-tool="format" hidden />
                <li className="fxp-chat-tool" data-fxp-tool="attach" hidden />
            </>
        );
        const launcher = fragment.querySelector<HTMLElement>('.fxp-launcher');
        const format = fragment.querySelector<HTMLButtonElement>('[data-format]');
        const attach = fragment.querySelector<HTMLButtonElement>('[data-attach]');
        const formatItem = fragment.querySelector<HTMLLIElement>('[data-fxp-tool=format]');
        const attachItem = fragment.querySelector<HTMLLIElement>('[data-fxp-tool=attach]');
        if (!launcher || !format || !attach || !formatItem || !attachItem) throw new Error('Missing FXP launcher');
        this.launcher = launcher;
        this.format = format;
        this.attach = attach;
        this.formatItem = formatItem;
        this.attachItem = attachItem;
        for (const button of [format, attach]) {
            button.addEventListener('pointerdown', event => {
                if (this.editor) this.saved = snapshot(this.editor);
                event.preventDefault();
            });
            button.addEventListener('click', event => {
                if (!event.isTrusted) return;
                if (button === this.format) this.openFormat();
                else this.openAttachment();
            });
        }
        formatItem.remove();
        attachItem.remove();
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
        this.publishers.dispose();
        this.formatter.dispose();
        this.wizard.dispose();
        this.style.remove();
        this.launcher.remove();
        this.formatItem.remove();
        this.attachItem.remove();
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
    private hide(): void {
        this.launcher.hidden = true;
        this.formatItem.hidden = true;
        this.attachItem.hidden = true;
    }
    private dock(tools: HTMLUListElement): void {
        const send = tools.querySelector(':scope > .js_post-message');
        if (!send) return;
        if (this.formatItem.parentElement !== tools || this.attachItem.parentElement !== tools ||
            this.formatItem.nextElementSibling !== this.attachItem || this.attachItem.nextElementSibling !== send) {
            tools.insertBefore(this.formatItem, send);
            tools.insertBefore(this.attachItem, send);
        }
        if (this.format.parentElement !== this.formatItem) this.formatItem.append(this.format);
        if (this.attach.parentElement !== this.attachItem) this.attachItem.append(this.attach);
        this.launcher.hidden = true;
        this.attach.hidden = false;
        this.formatItem.hidden = false;
        this.attachItem.hidden = false;
    }
    private undock(): void {
        if (this.format.parentElement !== this.launcher || this.attach.parentElement !== this.launcher) {
            this.launcher.append(this.format, this.attach);
        }
        this.formatItem.remove();
        this.attachItem.remove();
    }
    private reconcile(): void {
        this.frame = 0;
        this.publishers.sync();
        const active = eligibleEditor(document.activeElement);
        if (active) this.editor = active;
        const editor = this.editor;
        const toolbar = editor ? chatToolbar(editor) : null;
        const toolbarFocused = toolbar !== null && toolbar.contains(document.activeElement);
        if (!editor || !editor.isConnected || eligibleEditor(editor) !== editor ||
            (!active && !this.launcher.contains(document.activeElement) && !this.formatItem.contains(document.activeElement) &&
                !this.attachItem.contains(document.activeElement) && !toolbarFocused)) {
            this.hide();
            return;
        }
        if (this.publishers.has(editor) || (!canFormat(editor) && !canAttach(editor))) { this.hide(); return; }
        const rect = editor.getBoundingClientRect();
        const v = viewport();
        if (rect.bottom <= v.y || rect.top >= v.y + v.height) { this.hide(); return; }
        const tools = chatToolbar(editor);
        if (tools && canFormat(editor)) { this.format.hidden = false; this.dock(tools); return; }
        this.undock();
        this.format.hidden = !canFormat(editor);
        this.attach.hidden = !canAttach(editor);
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
    private openPublisher(editor: HTMLTextAreaElement, action: 'format' | 'attach'): void {
        if (eligibleEditor(editor) !== editor || !(action === 'format' ? canFormat(editor) : canAttach(editor))) return;
        this.editor = editor;
        this.saved = snapshot(editor);
        if (action === 'format') this.openFormat();
        else this.openAttachment();
    }
    private capture(): Snapshot | null {
        const editor = this.editor;
        if (!editor || !editor.isConnected) return null;
        const captured = document.activeElement === editor ? snapshot(editor) : this.saved ?? snapshot(editor);
        this.saved = null;
        this.hide();
        return captured;
    }
    private openFormat(): void {
        const captured = this.capture();
        if (!captured || !canFormat(captured.editor)) return;
        const nickname = isNicknameEditor(captured.editor);
        const defaultWhole = nickname || (captured.editor instanceof HTMLInputElement && captured.start === captured.end);
        this.formatter.open({ nickname, text:defaultWhole ? captured.whole : captured.text, whole:captured.whole,
            anchor:captured.editor, apply:(value, whole) => replace(captured, value, whole || defaultWhole, false) });
    }
    private openAttachment(): void {
        const captured = this.capture();
        if (!captured || !canAttach(captured.editor)) return;
        this.wizard.open(reference => replace(captured, ' ' + reference + ' ', false, true), captured.editor);
    }
}

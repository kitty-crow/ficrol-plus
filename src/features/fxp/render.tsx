import type { JSX } from 'react';
import { render2Frag } from '../../core/reactHelpers.tsx';
import { backgroundGradient, imageReference, markedPhotoId, markedDirectImage, parseMarkup } from './protocol.ts';
import type { FxpNode } from './protocol.ts';
import { parseCombinedMarkup } from './names.ts';
import { PUBLICATION_FORMATTING } from './scope.ts';
import { PhotoResolver } from './photos.ts';
import { PhotoPreview } from './preview.tsx';

const NICKNAMES = '.post-author, .comment-author, .profile-name, .profile-name a, a.js_user-popover, .js_user-popover > a, .conversation .message-author, .character-name, .user-name, .chat-sidebar-name-text, .chat-widget-title-text.js_chat-title, .js_live-messages .name, .js_live-notifications .name, .js_live-requests .name, .js_connected-account-switch .name, .profile-name-wrapper .profile-title, .profile-name-wrapper .name, .profile-name-wrapper > a, .user-profile-name, .user-box .name, .circled-user-box .name';
const TITLES = '.post-title, .album-title, .profile-title, h1, h2, h3, h4, h5, h6';
const NAMES = PUBLICATION_FORMATTING ? NICKNAMES + ', ' + TITLES : NICKNAMES;
const HISTORY = '.panel-messages .chat-conversations';
const CHAT = ['.conversation.clearfix', '.conversation .message-text', '.conversation .message-content',
    '.conversation-body .text', ...['.conversation', '.message-text', '.message-content'].map(selector => HISTORY + ' ' + selector)].join(', ');
const CHAT_METADATA = '.conversation-actions, .conversation-user, .time, .message-author, .conversation-edit';
const CONTENT = '.post-text, .comment-text, .js_comment-text, .comment-message, .comment-body, ' + CHAT;
const TARGETS = NAMES + ', ' + CONTENT;
const EXCLUDED = 'script, style, textarea, input, select, .message-text-plain, pre, code, [contenteditable]:not([contenteditable="false"]), .fxp-rendered, .fxp-controls, .fxp-modal, .fxp-launcher, .fxp-chat-tool, .fxp-publisher-tool, .fxp-dialog, .js_readmore_toggle';

function imageNode(id: string): JSX.Element {
    return <a className="fxp-attachment" data-fxp-photo={id} href={imageReference(id)}>
        <span className="fxp-photo-label">Escena de FicRol #{id}</span>
    </a>;
}

export function nodeView(node: FxpNode, key: number): JSX.Element {
    if (node.kind === 'text') return <span key={key}>{node.text}</span>;
    if (node.kind === 'image') return <span key={key}>{imageNode(node.id)}</span>;
    if (node.kind === 'direct-image') return <a key={key} className="fxp-attachment" href={node.url} aria-haspopup="dialog" target="_blank" rel="noopener noreferrer">
        <img src={node.url} alt="Escena de FicRol" loading="lazy" decoding="async" referrerPolicy="no-referrer"/>
    </a>;
    const children = node.children.map(nodeView);
    switch (node.mark) {
        case 'b': return <strong key={key}>{children}</strong>;
        case 'i': return <em key={key}>{children}</em>;
        case 'u': return <u key={key}>{children}</u>;
        case 's': return <s key={key}>{children}</s>;
        case 'sup': return <sup key={key}>{children}</sup>;
        case 'sub': return <sub key={key}>{children}</sub>;
        case 'size': return <span key={key} style={{ fontSize: node.value + 'px' }}>{children}</span>;
        case 'bggradient': return <span key={key} style={{ backgroundImage: backgroundGradient(node.value) ?? '' }}>{children}</span>;
        case 'highlight': return <span key={key} style={{ backgroundColor: node.value }}>{children}</span>;
        case 'color': return <span key={key} style={{ color: node.value }}>{children}</span>;
        case 'gradient': return <span key={key} className="fxp-gradient" style={{
            color: node.value.split(',')[0] ?? '#000000', backgroundImage: 'linear-gradient(90deg,' + node.value + ')'
        }}>{children}</span>;
        case 'font': return <span key={key} style={{ fontFamily: node.value }}>{children}</span>;
        case 'spoiler': return <details key={key} className="fxp-spoiler"><summary>Mostrar spoiler</summary>{children}</details>;
    }
}

const STYLE = `
.fxp-rendered {white-space: inherit; overflow-wrap:anywhere;}
.fxp-rendered.fxp-multiline {white-space:pre-wrap;}
.fxp-gradient {background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;}
.fxp-attachment {display:inline-flex!important;flex-direction:column;align-items:flex-start;max-width:100%;vertical-align:middle;gap:4px;}
.fxp-attachment img {display:block;max-width:100%;max-height:420px;object-fit:contain;border-radius:6px;}
.fxp-photo-label {font-size:.85em;}
.fxp-spoiler {display:block;}
`;

function renderedSource(source: string, nodes: FxpNode[]): DocumentFragment {
    return render2Frag(<span className={source.includes('\n') ? 'fxp-rendered fxp-multiline' : 'fxp-rendered'} data-fxp-source={source}>{nodes.map(nodeView)}</span>);
}

// FicRol emits native line breaks between text nodes. Join only uninterrupted
// text/BR siblings, leaving links, stickers, mentions and native controls alone.
function chatTextRun(text: Text): { source: string; nodes: Node[] } {
    const nodes: Node[] = [text];
    let source = text.data;
    for (let next = text.nextSibling; next instanceof Text || next instanceof HTMLBRElement; next = next.nextSibling) {
        const previous = nodes.at(-1) ?? null;
        source += next instanceof HTMLBRElement ? '\n' : previous instanceof HTMLBRElement ? next.data.replace(/^\r?\n/, '') : next.data;
        nodes.push(next);
    }
    return { source, nodes };
}

function renderOtherText(root: Element): void {
    if (root.closest(EXCLUDED)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    for (let cursor = walker.nextNode(); cursor; cursor = walker.nextNode()) {
        if (cursor instanceof Text && /[\[<]/.test(cursor.data)) texts.push(cursor);
    }
    for (const text of texts) {
        const parent = text.parentElement;
        if (!parent || parent.closest(EXCLUDED + ',form,nav,header,footer,label,option,[role=menu]') || parent.closest(TARGETS)) continue;
        const parsed = parseMarkup(text.data, false);
        if (parsed.changed) text.replaceWith(renderedSource(text.data, parsed.nodes));
    }
}


export class FxpRenderer {
    private readonly resolver = new PhotoResolver();
    private readonly preview = new PhotoPreview();
    private readonly style = document.createElement('style');
    private readonly viewport = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting || !(entry.target instanceof HTMLAnchorElement)) continue;
            this.viewport.unobserve(entry.target);
            this.load(entry.target).catch(() => { console.warn('FicRol Plus photo rendering failed'); });
        }
    }, { rootMargin: '160px' });
    private readonly watched = new WeakSet<HTMLAnchorElement>();
    private readonly mutations = new MutationObserver(records => this.changed(records));
    private readonly pending = new Set<Element>();
    private frame = 0;

    private readonly beforeEdit = (event: MouseEvent): void => {
        if (!(event.target instanceof Element)) return;
        const control = event.target.closest('a,button,[role=button],.dropdown-item');
        if (!control) return;
        const identity = [control.className, control.getAttribute('data-url'), control.getAttribute('aria-label'), control.textContent].join(' ');
        if (!/edit|editar|modificar/i.test(identity)) return;
        const scope = control.closest('.conversation,.conversation-body,.comment,.comment-item,.post,.post-item,[data-post-id],[data-comment-id]') ?? document.body;
        for (const rendered of scope.querySelectorAll('[data-fxp-source]')) {
            const source = rendered.getAttribute('data-fxp-source');
            if (source !== null) rendered.replaceWith(document.createTextNode(source));
        }
    };

    constructor() {
        document.addEventListener('click', this.beforeEdit, true);
        this.style.textContent = STYLE;
        document.head.append(this.style);
        this.scan(document.body);
        this.mutations.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    }

    dispose(): void {
        document.removeEventListener('click', this.beforeEdit, true);
        this.preview.dispose();
        this.mutations.disconnect();
        this.viewport.disconnect();
        cancelAnimationFrame(this.frame);
        this.pending.clear();
        this.style.remove();
    }

    private changed(records: MutationRecord[]): void {
        for (const record of records) {
            const target = record.target instanceof Element ? record.target : record.target.parentElement;
            if (target && (record.type !== 'attributes' || target.closest(TARGETS) || target.matches('.panel-messages,.chat-conversations'))) this.queue(target);
            for (const node of record.addedNodes) {
                if (node instanceof Element) this.queue(node);
            }
        }
        if (!this.frame) this.frame = requestAnimationFrame(() => this.flush());
    }

    private queue(element: Element): void {
        if (element.closest(EXCLUDED)) return;
        this.pending.add(element.closest(TARGETS) ?? element);
    }

    private flush(): void {
        this.frame = 0;
        const roots = Array.from(this.pending);
        this.pending.clear();
        for (const root of roots) {
            if (root.isConnected) this.scan(root);
        }
    }

    private scan(root: Element): void {
        const targets = root.matches(TARGETS) ? [root, ...root.querySelectorAll(TARGETS)] : Array.from(root.querySelectorAll(TARGETS));
        for (const target of targets) this.renderTarget(target);
        if (PUBLICATION_FORMATTING) renderOtherText(root);
        for (const anchor of root.querySelectorAll<HTMLAnchorElement>('a[data-fxp-photo]')) this.watch(anchor);
    }

    private renderTarget(target: Element): void {
        if (target.closest(EXCLUDED) || (!target.matches(NAMES) && target.closest('button'))) return;
        const namesOnly = target.matches(NAMES);
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
        const texts: Text[] = [];
        for (let cursor = walker.nextNode(); cursor; cursor = walker.nextNode()) {
            if (cursor instanceof Text) texts.push(cursor);
        }
        for (const node of texts) this.renderText(node, target, namesOnly);
        if (namesOnly) return;
        // FicRol may auto-link the reference before the extension sees the text.
        for (const anchor of target.querySelectorAll<HTMLAnchorElement>('a[href]')) {
            if (anchor.closest(EXCLUDED) || anchor.closest(NAMES + ', ' + CHAT_METADATA)) continue;
            const direct = markedDirectImage(anchor.href);
            if (direct) { anchor.replaceWith(renderedSource(anchor.href, [{ kind:'direct-image', url:direct }])); continue; }
            const id = markedPhotoId(anchor.href);
            if (id) anchor.replaceWith(renderedSource(anchor.href, [{ kind: 'image', id }]));
        }
    }

    private renderText(text: Text, target: Element, namesOnly: boolean): void {
        const parent = text.parentElement;
        if (!parent || parent.closest(EXCLUDED) || parent.closest(TARGETS) !== target) return;
        if (!namesOnly && parent.closest('a,button,' + CHAT_METADATA)) return;
        const allowFormatting = PUBLICATION_FORMATTING || namesOnly || target.matches(CHAT);
        const run = !namesOnly && target.matches(CHAT) ? chatTextRun(text) : { source:text.data, nodes:[text] };
        const result = parseCombinedMarkup(run.source, !namesOnly && !parent.closest('a'), allowFormatting);
        if (!result.changed) return;
        text.replaceWith(renderedSource(run.source, result.nodes));
        for (const sibling of run.nodes.slice(1)) sibling.parentNode && sibling.parentNode.removeChild(sibling);
    }

    private watch(anchor: HTMLAnchorElement): void {
        if (this.watched.has(anchor) || anchor.closest('.fxp-modal,.fxp-launcher')) return;
        this.watched.add(anchor);
        this.viewport.observe(anchor);
    }

    private async load(anchor: HTMLAnchorElement): Promise<void> {
        const id = anchor.getAttribute('data-fxp-photo');
        if (!id) return;
        const url = await this.resolver.resolve(id);
        if (!url || !anchor.isConnected) return;
        const image = render2Frag(<img src={url} alt={'Escena de FicRol #' + id} loading="lazy"
            decoding="async" referrerPolicy="no-referrer" />).querySelector('img');
        if (!image) return;
        image.addEventListener('error', () => { image.remove(); anchor.removeAttribute('aria-haspopup'); }, { once: true });
        anchor.setAttribute('aria-haspopup','dialog');
        anchor.prepend(image);
    }
}

import type { Preferences } from '../../core/preferences.ts';
import { visible } from '../../core/site.ts';
import { ChatDetails } from './details.tsx';
import { classifyHistory, scrollAction } from './history.ts';
import type { MessageId } from './history.ts';
import { layoutChat } from './layout.ts';
import type { ChatElements } from './layout.ts';
import { CHAT_STYLE } from './style.ts';

const SELECTOR = 'body.n_chat .js_conversation-container .panel-messages .chat-conversations.js_scroller';

function findChat(): ChatElements | null {
    for (const history of document.querySelectorAll<HTMLElement>(SELECTOR)) {
        const panel = history.closest<HTMLElement>('.panel-messages');
        if (!panel) continue;
        const composer = panel.querySelector<HTMLElement>('.chat-form');
        const body = history.parentElement;
        const rect = history.getBoundingClientRect();
        if (!composer || !body) continue;
        if (rect.width > 0 && rect.right > 0 && rect.left < innerWidth &&
            getComputedStyle(history).display !== 'none' && visible(composer)) {
            return { history, panel, composer, body };
        }
    }
    return null;
}

function messages(history: HTMLElement): MessageId[] {
    return Array.from(history.querySelectorAll('.conversation.clearfix'), element => element.id || element);
}

function atBottom(history: HTMLElement): boolean {
    return history.scrollHeight - history.clientHeight - history.scrollTop <= 4;
}

export class Chat {
    private active: ChatElements | null = null;
    private previous: MessageId[] = [];
    private lastTop = 0;
    private lastHeight = 0;
    private pinned = true;
    private frame = 0;
    private reset = false;
    private awaitingInitial = true;
    private lastLayout = '';
    private readonly details = new ChatDetails(() => this.schedule());
    private readonly sizes = new ResizeObserver(() => this.schedule());
    private readonly mutations = new MutationObserver(() => this.schedule());
    private readonly style = document.createElement('style');

    constructor(private preferences: Preferences) {
        this.style.textContent = CHAT_STYLE;
        document.head.appendChild(this.style);
        this.mutations.observe(document.body, {
            childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style']
        });
        document.addEventListener('click', this.onClick, true);
        window.addEventListener('resize', this.schedule);
        window.addEventListener('load', this.schedule, true);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', this.schedule);
        if (window.visualViewport) window.visualViewport.addEventListener('scroll', this.schedule);
        this.schedule();
    }

    setPreferences(preferences: Preferences): void {
        this.preferences = preferences;
        this.schedule();
    }

    dispose(): void {
        this.mutations.disconnect();
        cancelAnimationFrame(this.frame);
        this.detach();
        this.style.remove();
        document.removeEventListener('click', this.onClick, true);
        window.removeEventListener('resize', this.schedule);
        window.removeEventListener('load', this.schedule, true);
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', this.schedule);
        if (window.visualViewport) window.visualViewport.removeEventListener('scroll', this.schedule);
    }

    private readonly onClick = (event: MouseEvent): void => {
        if (event.target instanceof Element && event.target.closest('.js_chat-start')) {
            this.reset = true;
            this.schedule();
        }
    };

    private readonly schedule = (): void => {
        if (!this.frame) this.frame = requestAnimationFrame(() => this.update());
    };

    private readonly rememberScroll = (): void => {
        if (!this.active) return;
        const history = this.active.history;
        const ids = messages(history);
        if (ids.length !== this.previous.length || ids.some((id, i) => id !== (this.previous[i] ?? null))) return;
        this.lastTop = history.scrollTop;
        this.pinned = atBottom(history);
    };

    private detach(): void {
        this.sizes.disconnect();
        this.details.clear();
        const active = this.active;
        if (active) {
            active.history.classList.remove('ficrol-chat-history');
            active.history.style.removeProperty('--ficrol-history-height');
            active.history.removeEventListener('scroll', this.rememberScroll);
            active.panel.classList.remove('ficrol-chat-panel');
            active.body.classList.remove('ficrol-chat-body');
        }
        this.active = null;
        this.previous = [];
        this.lastTop = this.lastHeight = 0;
        this.pinned = true;
        this.lastLayout = '';
        this.awaitingInitial = true;
    }

    private attach(elements: ChatElements): void {
        this.detach();
        this.active = elements;
        elements.panel.classList.add('ficrol-chat-panel');
        elements.body.classList.add('ficrol-chat-body');
        elements.history.classList.add('ficrol-chat-history');
        elements.history.addEventListener('scroll', this.rememberScroll, { passive: true });
        this.sizes.observe(elements.panel);
        this.sizes.observe(elements.composer);
        for (const sibling of elements.body.children) {
            if (sibling !== elements.history) this.sizes.observe(sibling);
        }
    }

    private update(): void {
        this.frame = 0;
        const elements = findChat();
        if (!elements) {
            this.detach();
            this.reset = false;
            return;
        }
        const changed = !this.active || elements.history !== this.active.history || elements.panel !== this.active.panel ||
            elements.composer !== this.active.composer || elements.body !== this.active.body;
        if (changed) this.attach(elements);
        const ids = messages(elements.history);
        const change = classifyHistory({
            previous: this.previous, current: ids, changed, reset: this.reset, awaitingInitial: this.awaitingInitial
        });
        if (change.opening) this.details.collapse();
        this.details.sync(elements.panel, this.preferences.showEncryptionNotice);
        this.awaitingInitial = change.awaitingInitial;
        this.reset = false;
        this.lastLayout = layoutChat(elements, change.opening, this.lastLayout);
        const history = elements.history;
        switch (scrollAction(change, this.preferences.autoScroll, this.pinned)) {
            case 'bottom': history.scrollTop = history.scrollHeight; break;
            case 'anchor': history.scrollTop = this.lastTop + Math.max(0, history.scrollHeight - this.lastHeight); break;
            case 'restore': history.scrollTop = this.lastTop; break;
            case 'none': break;
        }
        this.previous = ids;
        this.lastTop = history.scrollTop;
        this.lastHeight = history.scrollHeight;
        this.pinned = atBottom(history);
    }
}

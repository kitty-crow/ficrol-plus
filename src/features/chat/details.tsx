import { render2Frag } from '../../core/reactHelpers.tsx';

export class ChatDetails {
    private container: HTMLElement | null = null;
    private button: HTMLButtonElement | null = null;
    private backRow: HTMLElement | null = null;
    private expanded = false;

    constructor(private readonly schedule: () => void) {}

    clear(): void {
        if (this.container) this.container.classList.remove('ficrol-chat-collapsed', 'ficrol-chat-expanded', 'ficrol-chat-no-notice');
        if (this.backRow) this.backRow.classList.remove('ficrol-chat-back');
        if (this.button) this.button.remove();
        this.container = null;
        this.button = null;
        this.backRow = null;
        this.expanded = false;
    }

    collapse(): void {
        this.expanded = false;
    }

    private attach(container: HTMLElement, header: HTMLElement): void {
        this.clear();
        const fragment = render2Frag(
            <button type="button" className="btn btn-sm btn-secondary ficrol-chat-details-toggle" />
        );
        const button = fragment.querySelector('button');
        if (!button) return;
        this.container = container;
        this.button = button;
        button.addEventListener('click', () => {
            this.expanded = !this.expanded;
            this.schedule();
        });
        (header.querySelector('.float-right') ?? header).prepend(button);
    }

    sync(panel: HTMLElement, showNotice: boolean): void {
        const container = panel.closest<HTMLElement>('.js_conversation-container');
        const header = panel.querySelector<HTMLElement>(':scope > .card-header');
        const title = container ? container.querySelector(':scope > .chat-custom-title-bar') : null;
        if (!container || !header || !title) {
            this.clear();
            return;
        }
        if (container !== this.container || !this.button || !this.button.isConnected || !header.contains(this.button)) {
            this.attach(container, header);
        }
        const backLink = container.querySelector('.js_messages-back-to-list');
        const back = backLink ? backLink.parentElement : null;
        const nextBack = back && back.parentElement === container ? back : null;
        this.updateBackRow(nextBack);
        const label = this.expanded ? 'Ocultar detalles' : 'Mostrar detalles';
        const button = this.button;
        if (button && button.getAttribute('aria-label') !== label) {
            button.setAttribute('aria-label', label);
            button.setAttribute('aria-expanded', String(this.expanded));
            button.title = label;
            button.textContent = this.expanded ? '▴' : '▾';
        }
        this.toggle(container, 'ficrol-chat-collapsed', !this.expanded);
        this.toggle(container, 'ficrol-chat-expanded', this.expanded);
        this.toggle(container, 'ficrol-chat-no-notice', !showNotice);
    }

    private updateBackRow(nextBack: HTMLElement | null): void {
        if (nextBack === this.backRow) return;
        if (this.backRow) this.backRow.classList.remove('ficrol-chat-back');
        this.backRow = nextBack;
        if (nextBack) nextBack.classList.add('ficrol-chat-back');
    }

    private toggle(container: HTMLElement, name: string, enabled: boolean): void {
        if (container.classList.contains(name) !== enabled) container.classList.toggle(name, enabled);
    }
}

import { PUBLICATION_FORMATTING } from '../fxp/scope.ts';
import { render2Frag } from '../../core/reactHelpers.tsx';

type PublisherAction = 'format' | 'attach';
type OpenPublisher = (editor: HTMLTextAreaElement, action: PublisherAction) => void;

interface PublisherMenu {
    readonly editor: HTMLTextAreaElement;
    readonly list: HTMLUListElement;
    readonly items: readonly HTMLLIElement[];
}

/** Native status tools belong to their own publisher, including dynamically opened forms. */
export class PublisherTools {
    private readonly menus = new Map<HTMLElement, PublisherMenu>();

    constructor(private readonly open: OpenPublisher) {}

    private remove(publisher: HTMLElement, menu: PublisherMenu): void {
        for (const item of menu.items) item.remove();
        this.menus.delete(publisher);
    }

    private create(editor: HTMLTextAreaElement, list: HTMLUListElement): PublisherMenu {
        const fragment = render2Frag(
            <>
                {PUBLICATION_FORMATTING && <li className="col-md-6 fxp-publisher-tool" role="listitem">
                    <button type="button" className="publisher-tools-tab link fxp-publisher-button"
                        aria-label="Formato Aa" aria-keyshortcuts="Alt+Shift+F" data-fxp-action="format">
                        <span className="mr5 fxp-publisher-format-icon" aria-hidden="true">Aa</span>Formato
                    </button>
                </li>}
                <li className="col-md-6 fxp-publisher-tool" role="listitem">
                    <button type="button" className="publisher-tools-tab link fxp-publisher-button"
                        aria-label="Adjuntar escena" data-fxp-action="attach">
                        <i className="fas fa-paperclip mr5" aria-hidden="true" />Adjuntar escena
                    </button>
                </li>
            </>
        );
        const items = Array.from(fragment.querySelectorAll<HTMLLIElement>('.fxp-publisher-tool'));
        for (const button of fragment.querySelectorAll<HTMLButtonElement>('button[data-fxp-action]')) {
            button.addEventListener('pointerdown', event => event.preventDefault());
            button.addEventListener('click', event => {
                if (!event.isTrusted) return;
                const action = button.getAttribute('data-fxp-action');
                if (action === 'format' || action === 'attach') this.open(editor, action);
            });
        }
        list.append(fragment);
        return { editor, list, items };
    }

    sync(): void {
        for (const [publisher, menu] of this.menus) {
            const valid = publisher.isConnected && publisher.contains(menu.editor) && publisher.contains(menu.list) &&
                menu.items.every(item => item.parentElement === menu.list);
            if (!valid) this.remove(publisher, menu);
        }
        for (const publisher of document.querySelectorAll<HTMLElement>('.publisher')) {
            if (this.menus.has(publisher)) continue;
            const editor = publisher.querySelector<HTMLTextAreaElement>(':scope > .publisher-message textarea');
            const list = publisher.querySelector<HTMLUListElement>(':scope > .publisher-slider > .publisher-tools-tabs > ul.row');
            if (!editor || !list) continue;
            this.menus.set(publisher, this.create(editor, list));
        }
    }

    has(editor: HTMLElement): boolean {
        const publisher = editor.closest<HTMLElement>('.publisher');
        if (!publisher) return false;
        const menu = this.menus.get(publisher) ?? null;
        return menu !== null && menu.editor === editor;
    }

    dispose(): void {
        for (const [publisher, menu] of this.menus) this.remove(publisher, menu);
    }
}

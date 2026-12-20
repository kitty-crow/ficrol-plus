import { visible } from '../../core/site.ts';

interface Bounds {
    top: number;
    bottom: number;
}

export interface ChatElements {
    history: HTMLElement;
    panel: HTMLElement;
    body: HTMLElement;
    composer: HTMLElement;
}

function viewport(): Bounds {
    const viewport = window.visualViewport;
    const top = viewport ? viewport.offsetTop : 0;
    let bottom = top + (viewport ? viewport.height : innerHeight);
    for (const bar of document.querySelectorAll('.navbar-wrapper')) {
        const rect = bar.getBoundingClientRect();
        if (visible(bar) && rect.top > top && rect.top < bottom && rect.bottom >= bottom - 24) bottom = rect.top;
    }
    return { top, bottom: bottom - 8 };
}

/** Measure the composer and keyboard rather than assuming fixed toolbar heights. */
export function layoutChat(elements: ChatElements, opening: boolean, lastLayout: string): string {
    const { history, panel } = elements;
    const view = viewport();
    const rect = history.getBoundingClientRect();
    const docTop = rect.top + window.scrollY;
    const chrome = Math.max(0, panel.getBoundingClientRect().bottom - rect.bottom);
    const room = view.bottom - view.top;
    const height = Math.max(64, Math.floor(room - docTop - chrome));
    const value = height + 'px';
    if (history.style.getPropertyValue('--ficrol-history-height') !== value) {
        history.style.setProperty('--ficrol-history-height', value);
    }
    const key = [Math.round(docTop), Math.round(chrome), Math.round(room), Math.round(view.top)].join(':');
    if (!opening && key === lastLayout) return lastLayout;
    const target = Math.max(0, Math.ceil(docTop + height + chrome - room - view.top));
    if (Math.abs(window.scrollY - target) > 1) window.scrollTo(window.scrollX, target);
    return key;
}

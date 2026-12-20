// Adapted from kittycrypto-gg/website, src/reactHelpers.tsx (d10f903).
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

export function render2Mkup(node: ReactNode): string {
    return renderToStaticMarkup(<>{node}</>);
}

export function render2Frag(node: ReactNode): DocumentFragment {
    const template = document.createElement('template');
    template.innerHTML = render2Mkup(node);
    return document.importNode(template.content, true);
}

export async function waitForDomPaint(cycles = 2): Promise<void> {
    for (let i = 0; i < cycles; i += 1) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    }
}

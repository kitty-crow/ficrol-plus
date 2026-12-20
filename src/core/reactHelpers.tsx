// Adapted from kittycrypto-gg/website, src/reactHelpers.tsx (d10f903).
import type { JSX } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

/** Render trusted JSX to static HTML without mounting a React root. */
export function render2Mkup(node: JSX.Element): string {
    return renderToStaticMarkup(<>{node}</>);
}

/** Convert trusted JSX into a detached document fragment. */
export function render2Frag(node: JSX.Element): DocumentFragment {
    const template = document.createElement('template');
    template.innerHTML = render2Mkup(node);
    return document.importNode(template.content, true);
}

/** Wait for the requested number of animation frames. */
export async function waitForDomPaint(cycles: number = 2): Promise<void> {
    for (let i = 0; i < cycles; i += 1) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    }
}

export const SITE_ORIGIN = 'https://ficrol.com';

/** Restrict the extension to the top-level FicRol origin. */
export function isFicRol(): boolean {
    return location.origin === SITE_ORIGIN && window.top === window;
}

/** Check whether an element occupies visible horizontal viewport space. */
export function visible(node: Element): boolean {
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth &&
        getComputedStyle(node).visibility !== 'hidden';
}

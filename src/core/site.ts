export const SITE_ORIGIN = 'https://ficrol.com';

export function isFicRol(): boolean {
    return location.origin === SITE_ORIGIN && window.top === window;
}

export function visible(node: Element): boolean {
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth &&
        getComputedStyle(node).visibility !== 'hidden';
}

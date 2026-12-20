/** Annotate login fields for the browser's built-in credential manager, without reading values. */
export function installAutofill(): () => void {
    function annotate(): void {
        for (const form of document.forms) {
            const route = [location.pathname, form.getAttribute('action'), form.getAttribute('data-url')].filter(Boolean).join(' ');
            if (!/(?:signin|login)/i.test(route) || /(?:signup|register|reset|recover)/i.test(route)) continue;
            const passwords = form.querySelectorAll<HTMLInputElement>('input[type=password]');
            const users = form.querySelectorAll<HTMLInputElement>('input[type=email],input[name=username],input[name=email],input[name=email_username],input[name=login]');
            const password = passwords.item(0);
            const user = users.item(0);
            if (passwords.length !== 1 || users.length !== 1 || !password || !user) continue;
            if (!user.autocomplete || user.autocomplete === 'off') user.autocomplete = 'username';
            if (!password.autocomplete || password.autocomplete === 'off') password.autocomplete = 'current-password';
        }
    }
    annotate();
    const observer = new MutationObserver(annotate);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    return () => observer.disconnect();
}

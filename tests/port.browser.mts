import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';

const fixture = await readFile(new URL('./fixtures/chat.html', import.meta.url), 'utf8');
const extension = fileURLToPath(new URL('../dist/extension/content.js', import.meta.url));
const webkit = fileURLToPath(new URL('../dist/webkit/ficrol-plus.js', import.meta.url));
let browser: Browser;
let launched = false;

before(async () => {
    const path = process.env.CHROMIUM_EXECUTABLE ?? null;
    browser = await chromium.launch(path ? { executablePath: path, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : {});
    launched = true;
});
after(async () => { if (launched) await browser.close(); });

async function pageFixture(bundle: string, origin = 'https://ficrol.com'): Promise<Page> {
    const page = await browser.newPage({ viewport: { width: 393, height: 757 } });
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: fixture }));
    await page.goto(origin + '/messages');
    for (let id = 1; id <= 10; id += 1) await addMessage(page, id);
    if (bundle) await page.addScriptTag({ path: bundle });
    return page;
}

async function addMessage(page: Page, id: number, prepend = false): Promise<void> {
    await page.evaluate(({ id, prepend }) => {
        const list = document.querySelector('.chat-conversations ul');
        if (!list) throw new Error('Missing test history');
        const row = document.createElement('li');
        const message = document.createElement('div');
        message.className = 'conversation clearfix ' + (id % 2 ? 'left' : 'right');
        message.id = String(id);
        message.textContent = 'Synthetic message ' + id;
        row.append(message);
        if (prepend) list.prepend(row);
        else list.append(row);
    }, { id, prepend });
}

async function settled(page: Page): Promise<void> {
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
}

async function scrollState(page: Page): Promise<{ top: number; max: number; composer: number; navbar: number }> {
    return page.locator('.chat-conversations').evaluate(history => {
        const composer = document.querySelector('.chat-form');
        const navbar = document.querySelector('.navbar-wrapper');
        if (!composer || !navbar) throw new Error('Missing test fixture');
        return { top: history.scrollTop, max: history.scrollHeight - history.clientHeight,
            composer: composer.getBoundingClientRect().bottom, navbar: navbar.getBoundingClientRect().top };
    });
}

test('browser bundle keeps history independent, follows messages and respects saved preferences', async () => {
    const page = await pageFixture(extension);
    try {
        await page.waitForFunction(() => {
            const h = document.querySelector('.ficrol-chat-history');
            return h && h.scrollHeight > h.clientHeight && Math.abs(h.scrollHeight - h.clientHeight - h.scrollTop) <= 4;
        });
        let state = await scrollState(page);
        assert.ok(state.composer <= state.navbar);
        await page.locator('.chat-conversations').evaluate(h => { h.scrollTop = 180; });
        await settled(page);
        await addMessage(page, 11);
        await settled(page);
        state = await scrollState(page);
        assert.ok(Math.abs(state.top - state.max) <= 4);
        await page.getByRole('button', { name: 'Información y enlaces de FicRol' }).click();
        await page.getByLabel('Desplazamiento automático').uncheck();
        await page.keyboard.press('Escape');
        await page.locator('.chat-conversations').evaluate(h => { h.scrollTop = 180; });
        await settled(page);
        await addMessage(page, 12);
        await settled(page);
        assert.equal((await scrollState(page)).top, 180);
        await addMessage(page, 0, true);
        await settled(page);
        assert.equal((await scrollState(page)).top, 280);
        await page.reload();
        await page.addScriptTag({ path: extension });
        await page.getByRole('button', { name: 'Información y enlaces de FicRol' }).click();
        assert.equal(await page.getByLabel('Desplazamiento automático').isChecked(), false);
    } finally { await page.close(); }
});

test('chat details, compact footer and advertisement visibility', async () => {
    const page = await pageFixture(extension);
    try {
        const details = page.getByRole('button', { name: 'Mostrar detalles' });
        await details.waitFor();
        assert.equal(await page.locator('.js_chat-privacy-banner').isVisible(), false);
        await details.click();
        await page.locator('.js_chat-privacy-banner').waitFor();
        const info = page.getByRole('button', { name: 'Información y enlaces de FicRol' });
        await info.click();
        assert.equal(await page.getByRole('link', { name: 'Condiciones' }).isVisible(), true);
        const brand = page.getByRole('img', { name: 'FicRol Plus' });
        await brand.waitFor();
        assert.ok(await brand.evaluate((image: HTMLImageElement) => image.naturalWidth > 0));
        await page.getByLabel('Mostrar aviso de cifrado').uncheck();
        await page.locator('.js_chat-privacy-banner').waitFor({ state: 'hidden' });
        assert.equal(await page.getByLabel('Menú de información compacto').count(), 0);
        assert.equal(await page.locator('#ficrol-footer-panel .row.footer').count(), 1);
        await page.setViewportSize({ width: 1280, height: 757 });
        await page.waitForFunction(() => document.querySelector('.main-wrapper > .row.footer') !== null);
        await page.setViewportSize({ width: 393, height: 757 });
        await page.waitForFunction(() => document.querySelector('#ficrol-footer-panel .row.footer') !== null);
        assert.equal(await page.locator('#ad-fixture').isVisible(), true);
        await page.keyboard.press('Escape');
        await page.locator('.navbar-wrapper').evaluate(el => el.remove());
        await page.locator('#ficrol-footer-fallback').waitFor();
        await page.locator('#ficrol-footer-fallback').click();
        assert.equal(await page.getByLabel('Desplazamiento automático').isVisible(), true);
    } finally { await page.close(); }
});

test('Swift bundle requests UserDefaults and supports the existing native bridge', async () => {
    const page = await pageFixture('');
    try {
        await page.evaluate(() => {
            document.body.dataset.nativeAction = '';
            window.webkit = { messageHandlers: { ficrolNativeSettings: { postMessage(action) {
                document.body.dataset.nativeAction = action;
            } } } };
        });
        await page.addScriptTag({ path: webkit });
        await page.waitForFunction(() => document.body.getAttribute('data-native-action') === 'chatAutoScroll');
        await page.evaluate(() => {
            const bridge = window.ficrolChatScroll ?? null;
            if (!bridge) throw new Error('Missing native chat bridge');
            bridge.setShowEncryptionNotice(false);
        });
        await page.getByRole('button', { name: 'Mostrar detalles' }).click();
        assert.equal(await page.locator('.js_chat-privacy-banner').isVisible(), false);
        await page.getByRole('button', { name: 'Información y enlaces de FicRol' }).click();
        await page.getByRole('button', { name: 'Ajustes de la aplicación' }).click();
        assert.equal(await page.evaluate(() => document.body.getAttribute('data-native-action')), 'open');
    } finally { await page.close(); }
});

test('both bundles leave unrelated websites untouched', async () => {
    for (const bundle of [extension, webkit]) {
        const page = await pageFixture(bundle, 'https://example.com');
        try {
            assert.equal(await page.locator('#ficrol-footer-panel').count(), 0);
            assert.equal(await page.locator('.ficrol-chat-history').count(), 0);
            assert.equal(await page.locator('#ad-fixture').isVisible(), true);
        } finally { await page.close(); }
    }
});

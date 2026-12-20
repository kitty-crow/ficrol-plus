import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import { fileURLToPath } from 'node:url';

const origin = 'https://ficrol.com';
const photo = 'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/photos/2026/12/test.png';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jTCQAAAAASUVORK5CYII=', 'base64');
const extension = fileURLToPath(new URL('../dist/extension/content.js', import.meta.url));
const webkit = fileURLToPath(new URL('../dist/webkit/ficrol-plus.js', import.meta.url));
const main = '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body>' +
    '<a class="post-author" href="/character/Kitty">[color=#9370db][b]Kitty[/b][/color]</a>' +
    '<div class="post-text">A [i]story[/i] [fp:img:41]</div>' +
    '<div class="comment-text"><a href="https://ficrol.com/image/41#fxp-img-v1">https://ficrol.com/image/41#fxp-img-v1</a></div>' +
    '<div class="post-text">[color=evil]Not styled[/color] &lt;script&gt;bad&lt;/script&gt;</div>' +
    '<div class="chat-form"><textarea></textarea><button type="button">Send</button></div>' +
    '<div class="comment-form"><textarea></textarea></div></body>';
const listing = '<!doctype html><body><a href="/character/Kitty/images/create">Crear álbum</a></body>';
const creation = '<!doctype html><body><form method="post" action="/character/Kitty/images/create">' +
    '<label>Nombre<input name="title"></label><label>Privacidad<select name="privacy"><option value="friends">Amigos</option>' +
    '<option value="public">Público</option></select></label><button type="submit">Crear álbum</button></form></body>';
const album = '<!doctype html><body><h2>FicRolPlus</h2><input name="file" type="file" accept="image/*">' +
    '<a class="js_lightbox" data-id="41" href="https://ficrol.com/image/41" data-image="' + photo + '">Old photo</a></body>';

let browser: Browser;
before(async () => {
    const executablePath = process.env.CHROMIUM_EXECUTABLE;
    browser = await chromium.launch(executablePath ? { executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : {});
});
after(async () => { await browser?.close(); });

async function publicPhoto(id: string): Promise<string> {
    return '<!doctype html><body><a class="js_lightbox" data-id="' + id + '" href="' + origin + '/image/' + id +
        '" data-image="' + photo + '"><img src="' + photo + '"></a></body>';
}

interface Fixture {
    page: Page;
    creations: URLSearchParams[];
    photoRequests: string[];
}

async function fixture(bundle: string): Promise<Fixture> {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    const creations: URLSearchParams[] = [];
    const photoRequests: string[] = [];
    await page.context().addCookies([{ name: 'synthetic-session', value: 'example', url: origin }]);
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.href === photo) {
            await route.fulfill({ contentType: 'image/png', body: png });
            return;
        }
        if (url.origin !== origin) { await route.abort(); return; }
        if (/^\/image\/\d+$/.test(url.pathname)) {
            const id = url.pathname.split('/').at(-1) ?? '';
            photoRequests.push(route.request().headers().cookie ?? '');
            await route.fulfill({ contentType: 'text/html; charset=utf-8', body: id === '99' ? '<html>Private</html>' : await publicPhoto(id) });
            return;
        }
        if (url.pathname === '/character/Kitty/images') { await route.fulfill({ contentType: 'text/html; charset=utf-8', body: listing }); return; }
        if (url.pathname === '/character/Kitty/images/create') {
            if (route.request().method() === 'POST') {
                creations.push(new URLSearchParams(route.request().postData() ?? ''));
                await route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<body><a href="/character/Kitty/album/7">FicRolPlus</a></body>' });
                return;
            }
            await route.fulfill({ contentType: 'text/html; charset=utf-8', body: creation }); return;
        }
        if (url.pathname === '/character/Kitty/album/7') { await route.fulfill({ contentType: 'text/html; charset=utf-8', body: album }); return; }
        await route.fulfill({ contentType: 'text/html; charset=utf-8', body: main });
    });
    await page.goto(origin + '/messages');
    await page.addScriptTag({ path: bundle });
    return { page, creations, photoRequests };
}

test('FXP renders names, posts, auto-linked comments and dynamic messages with public-only photo lookup', async () => {
    for (const bundle of [extension, webkit]) {
        const { page, photoRequests } = await fixture(bundle);
        try {
            assert.equal(await page.locator('.post-author strong').textContent(), 'Kitty');
            assert.equal(await page.locator('.post-text em').textContent(), 'story');
            await page.locator('.post-text .fxp-attachment img').waitFor();
            await page.locator('.comment-text .fxp-attachment img').waitFor();
            assert.ok(photoRequests.length > 0);
            assert.ok(photoRequests.every(cookie => cookie === ''));
            assert.equal(await page.locator('script').count(), 1); // only the injected test bundle
            assert.match(await page.locator('.post-text').last().textContent() ?? '', /\[color=evil\]Not styled/);
            await page.evaluate(() => {
                const node = document.createElement('div');
                node.className = 'conversation clearfix';
                node.textContent = '[u]New[/u] [fp:img:99]';
                document.body.append(node);
            });
            await page.locator('.conversation u').waitFor();
            assert.equal(await page.locator('.conversation u').textContent(), 'New');
            assert.equal(await page.locator('.conversation .fxp-attachment').getAttribute('href'), origin + '/image/99#fxp-img-v1');
            assert.equal(await page.locator('.conversation img').count(), 0);
        } finally { await page.close(); }
    }
});

test('composer inserts formatting and an existing public image without submitting', async () => {
    const { page } = await fixture(extension);
    try {
        const composer = page.locator('.chat-form textarea');
        await composer.fill('hello world');
        await composer.evaluate((editor: HTMLTextAreaElement) => editor.setSelectionRange(6, 11));
        await page.locator('.chat-form').getByRole('button', { name: 'Negrita' }).click();
        assert.equal(await composer.inputValue(), 'hello [b]world[/b]');
        await page.locator('.chat-form').getByRole('button', { name: 'Adjuntar escena' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('Enlace o ID de FicRol').fill('41');
        await dialog.getByRole('button', { name: 'Insertar enlace' }).click();
        await dialog.waitFor({ state: 'detached' });
        assert.match(await composer.inputValue(), /https:\/\/ficrol\.com\/image\/41#fxp-img-v1/);
        assert.equal(await page.locator('.post-text').count(), 2);
    } finally { await page.close(); }
});

test('album wizard creates public album using native form and detects photo uploaded by native control', async () => {
    const { page, creations } = await fixture(extension);
    try {
        const comment = page.locator('.comment-form textarea');
        await comment.fill('Mi turno');
        await page.locator('.comment-form').getByRole('button', { name: 'Adjuntar escena' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('Tu personaje (nombre de usuario o enlace de perfil)').fill('Kitty');
        await dialog.getByLabel('Imagen', { exact: true }).setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: png });
        await dialog.getByRole('button', { name: 'Buscar o crear álbum público' }).click();
        const frame = page.frameLocator('iframe[title="Álbum de FicRol"]');
        await frame.getByRole('heading', { name: 'FicRolPlus' }).waitFor();
        assert.equal(creations.length, 1);
        assert.equal(creations[0]?.get('title'), 'FicRolPlus');
        assert.equal(creations[0]?.get('privacy'), 'public');
        const input = frame.locator('input[type=file]');
        await input.evaluate((file: HTMLInputElement) => {
            file.addEventListener('change', () => {
                if (file.files?.item(0)?.name !== 'test.png') return;
                const link = document.createElement('a');
                link.className = 'js_lightbox';
                link.dataset.id = '42';
                link.href = 'https://ficrol.com/image/42';
                link.textContent = 'New uploaded image';
                document.body.append(link);
            });
        });
        await dialog.getByRole('button', { name: 'Subir imagen al álbum' }).click();
        assert.match(await dialog.getByRole('status').textContent() ?? '', /confirma/);
        await dialog.getByLabel(/Confirmo que es mi álbum público/).check();
        await dialog.getByRole('button', { name: 'Subir imagen al álbum' }).click();
        await dialog.waitFor({ state: 'detached' });
        assert.match(await comment.inputValue(), /Mi turno https:\/\/ficrol\.com\/image\/42#fxp-img-v1/);
    } finally { await page.close(); }
});

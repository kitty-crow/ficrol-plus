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
    '<div class="comment-form"><textarea></textarea></div>' +
    '<style>body.msn-mode .card{background:#dceffc;color:#183b72;border-radius:4px}body.msn-mode .btn-primary{background:#2469a5;color:white}body.msn-mode input{background:#fff;border:1px solid #6f9cc9}</style>' +
    '<div class="card"><label>Nickname<input name="nickname" value="Hello Kitty" maxlength="60"></label><input name="title" value="A starter"><input name="search" type="search"><div contenteditable="true" id="rich">A rich title</div>' +
    '<button class="btn-primary">Native primary</button><input readonly value="No"></div>' +
    '<form><input type="text" name="login"><input type="password" name="password"></form>' +
    '<h2 class="custom-title">&lt;strong&gt;Title&lt;/strong&gt;</h2></body>';
const listing = '<!doctype html><body><a href="/character/Kitty/images/create">Crear álbum</a></body>';
const creation = '<!doctype html><body><form method="post" action="/character/Kitty/images/create">' +
    '<label>Nombre<input name="title"></label><label>Privacidad<select name="privacy"><option value="friends">Amigos</option>' +
    '<option value="public">Público</option></select></label><button type="submit">Crear álbum</button></form></body>';
const album = '<!doctype html><body><h2>FicRolPlus</h2><input name="file" type="file" accept="image/*">' +
    '<a class="js_lightbox" data-id="41" href="https://ficrol.com/image/41" data-image="' + photo + '">Old photo</a></body>';

let browser: Browser;
let launched = false;
before(async () => {
    const executablePath = process.env.CHROMIUM_EXECUTABLE ?? null;
    browser = await chromium.launch(executablePath ? { executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : {});
    launched = true;
});
after(async () => { if (launched) await browser.close(); });

async function publicPhoto(id: string): Promise<string> {
    return '<!doctype html><body><a class="js_lightbox" data-id="' + id + '" href="' + origin + '/image/' + id +
        '" data-image="' + photo + '"><img src="' + photo + '"></a></body>';
}

interface Fixture {
    page: Page;
    creations: URLSearchParams[];
    photoRequests: string[];
}

async function fixture(bundle: string, albumMarkup = album): Promise<Fixture> {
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
        if (url.pathname === '/character/Kitty/images/create' && route.request().method() === 'POST') {
            creations.push(new URLSearchParams(route.request().postData() ?? ''));
            await route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<body><a href="/character/Kitty/album/7">FicRolPlus</a></body>' });
            return;
        }
        if (url.pathname === '/character/Kitty/images/create') { await route.fulfill({ contentType: 'text/html; charset=utf-8', body: creation }); return; }
        if (url.pathname === '/character/Kitty/album/7') { await route.fulfill({ contentType: 'text/html; charset=utf-8', body: albumMarkup }); return; }
        await route.fulfill({ contentType: 'text/html; charset=utf-8', body: main });
    });
    await page.goto(origin + '/messages');
    await page.addScriptTag({ path: bundle });
    return { page, creations, photoRequests };
}

test('FXP formats names and chats, but only renders image references in posts and comments', async () => {
    for (const bundle of [extension, webkit]) {
        const { page, photoRequests } = await fixture(bundle);
        try {
            assert.equal(await page.locator('.post-author strong').textContent(), 'Kitty');
            assert.equal(await page.locator('.post-text em').count(), 0);
            assert.match(await page.locator('.post-text').first().textContent() ?? '', /\[i\]story\[\/i\]/);
            assert.equal(await page.locator('.custom-title').textContent(), '<strong>Title</strong>');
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
        await page.getByRole('button', { name: 'Formato Aa' }).click();
        const editor = page.getByRole('dialog', { name:'Editor de formato FicRol Plus' });
        await editor.getByRole('button', { name:'Negrita' }).click();
        assert.equal(await editor.locator('.fxp-preview strong').textContent(), 'world');
        await editor.getByRole('button', { name:'Aplicar al campo' }).click();
        assert.equal(await composer.inputValue(), 'hello [b]world[/b]');
        await composer.focus();
        await page.getByRole('button', { name: 'Adjuntar escena' }).click();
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
        await page.getByRole('button', { name: 'Adjuntar escena' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('Tu personaje (nombre de usuario o enlace de perfil)').fill('Kitty');
        await dialog.getByLabel('Imagen', { exact: true }).setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: png });
        await dialog.getByRole('button', { name: 'Buscar o crear álbum público' }).click();
        const frame = page.frameLocator('iframe[title="Álbum de FicRol"]');
        await frame.getByRole('heading', { name: 'FicRolPlus' }).waitFor();
        assert.equal(creations.length, 1);
        const created = creations[0] ?? null;
        assert.ok(created);
        assert.equal(created.get('title'), 'FicRolPlus');
        assert.equal(created.get('privacy'), 'public');
        const input = frame.locator('input[type=file]');
        await input.evaluate((file: HTMLInputElement) => {
            file.addEventListener('change', () => {
                const selected = file.files ? file.files.item(0) : null;
                if (!selected || selected.name !== 'test.png') return;
                const link = document.createElement('a');
                link.className = 'js_lightbox';
                link.dataset.id = '42';
                link.href = 'https://ficrol.com/image/42';
                link.textContent = 'New uploaded image';
                const card = document.createElement('div');
                card.className = 'card';
                const menu = document.createElement('div');
                menu.className = 'dropdown';
                const toggle = document.createElement('button');
                toggle.className = 'dropdown-toggle';
                toggle.textContent = 'Opciones';
                const hide = document.createElement('button');
                hide.textContent = '🙈 Ocultar del perfil';
                hide.hidden = true;
                toggle.addEventListener('click', () => { hide.hidden = false; });
                hide.addEventListener('click', () => {
                    hide.textContent = 'Mostrar en el perfil';
                    window.parent.document.body.dataset.hiddenPhoto = '42';
                });
                menu.append(toggle, hide);
                card.append(link, menu);
                document.body.append(card);
            });
        });
        await dialog.getByRole('button', { name: 'Subir imagen al álbum' }).click();
        assert.match(await dialog.getByRole('status').textContent() ?? '', /confirma/);
        await dialog.getByLabel(/Confirmo que es mi álbum público/).check();
        await dialog.getByRole('button', { name: 'Subir imagen al álbum' }).click();
        await dialog.waitFor({ state: 'detached' });
        assert.equal(await page.locator('body').getAttribute('data-hidden-photo'), '42');
        assert.match(await comment.inputValue(), /Mi turno https:\/\/ficrol\.com\/image\/42#fxp-img-v1/);
    } finally { await page.close(); }
});

test('nickname formatting, HTML syntax, theme, modal bounds and restricted fields', async () => {
    for (const bundle of [extension, webkit]) {
        const { page } = await fixture(bundle);
        try {
            await page.setViewportSize({ width:320, height:500 });
            await page.evaluate(() => document.body.classList.add('msn-mode'));
            const title = page.locator('input[name=nickname]');
            await title.focus();
            await title.evaluate((input: HTMLInputElement) => input.setSelectionRange(6,11));
            await page.getByRole('button', { name:'Formato Aa' }).click();
            const dialog = page.getByRole('dialog', { name:'Editor de formato FicRol Plus' });
            await dialog.getByLabel('Sintaxis').selectOption('xml');
            await dialog.getByRole('button', { name:'Negrita' }).click();
            assert.equal(await dialog.getByLabel('Texto y formato').inputValue(), '<b>Kitty</b>');
            assert.equal(await dialog.locator('.fxp-preview strong').textContent(), 'Kitty');
            const bounds = await dialog.boundingBox();
            assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 320 && bounds.y + bounds.height <= 500);
            assert.equal(await dialog.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(220, 239, 252)');
            await dialog.getByRole('button', { name:'Aplicar al campo' }).click();
            assert.equal(await title.inputValue(), 'Hello <b>Kitty</b>');
            assert.equal(await page.locator('.custom-title strong').count(), 0);
            for (const selector of ['input[name=title]', 'input[name=search]', '#rich']) {
                const field = page.locator(selector);
                await field.focus();
                await page.locator('.fxp-launcher').waitFor({ state:'hidden' });
                await field.press('Alt+Shift+f');
                assert.equal(await dialog.count(), 0);
            }
            const comment = page.locator('.comment-form textarea');
            await comment.focus();
            await page.getByRole('button', { name:'Adjuntar escena' }).waitFor();
            assert.equal(await page.getByRole('button', { name:'Formato Aa' }).isVisible(), false);
            await comment.press('Alt+Shift+f');
            assert.equal(await dialog.count(), 0);
            await page.locator('input[name=login]').focus();
            await page.locator('.fxp-launcher').waitFor({ state:'hidden' });
            await page.locator('input[type=password]').focus();
            assert.equal(await page.locator('.fxp-launcher').isVisible(), false);
        } finally { await page.close(); }
    }
});

test('native upload flag is marked before file change and unknown hiding controls do not insert automatically', async () => {
    for (const withFlag of [true,false]) {
        const fixtureAlbum = '<body><h2>FicRolPlus</h2><form><input type="file" accept="image/*">' +
            (withFlag ? '<label><input type="checkbox" name="hide">Ocultar del perfil</label>' : '') +
            '</form><div class="card"><a class="js_lightbox" href="/image/41" data-id="41">Old image</a>' +
            '<button onclick="window.parent.document.body.dataset.oldClicked=\'yes\'">Ocultar del perfil</button></div></body>';
        const { page } = await fixture(extension, fixtureAlbum);
        try {
            const comment = page.locator('.comment-form textarea');
            await comment.fill('Mi turno');
            await page.getByRole('button', { name:'Adjuntar escena' }).click();
            const dialog = page.getByRole('dialog');
            await dialog.getByLabel('Tu personaje (nombre de usuario o enlace de perfil)').fill('Kitty');
            await dialog.getByLabel('Imagen', { exact:true }).setInputFiles({ name:'test.png', mimeType:'image/png', buffer:png });
            await dialog.getByRole('button', { name:'Buscar o crear álbum público' }).click();
            const frame = page.frameLocator('iframe[title="Álbum de FicRol"]');
            const input = frame.locator('input[type=file]');
            await input.waitFor();
            await input.evaluate((file: HTMLInputElement) => {
                file.addEventListener('change', () => {
                    const hidden = file.form ? file.form.querySelector<HTMLInputElement>('[name=hide]') : null;
                    window.parent.document.body.dataset.uploadHidden = String(hidden ? hidden.checked : false);
                    const link = document.createElement('a');
                    link.className = 'js_lightbox';
                    link.dataset.id = '42';
                    link.href = '/image/42';
                    link.textContent = 'New photo';
                    document.body.append(link);
                });
            });
            await dialog.getByLabel(/Confirmo que es mi álbum público/).check();
            await dialog.getByRole('button', { name:'Subir imagen al álbum' }).click();
            if (withFlag) {
                await dialog.waitFor({ state:'detached' });
                assert.match(await comment.inputValue(), /image\/42#fxp-img-v1/);
                assert.equal(await page.locator('body').getAttribute('data-upload-hidden'), 'true');
            } else {
                await frame.locator('a[data-id="42"]').waitFor();
                await dialog.getByText('No se ha podido confirmar «Ocultar del perfil».', { exact:false }).waitFor();
                assert.equal(await comment.inputValue(), 'Mi turno');
                assert.equal(await page.locator('body').getAttribute('data-upload-hidden'), 'false');
            }
            assert.equal(await page.locator('body').getAttribute('data-old-clicked'), null);
        } finally { await page.close(); }
    }
});

test('background gradient preview and modal-scoped undo and redo work in both bundles', async () => {
    for (const bundle of [extension, webkit]) {
        const { page } = await fixture(bundle);
        try {
            const composer = page.locator('.chat-form textarea');
            await composer.fill('hello world');
            await composer.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(6, 11));
            await page.getByRole('button', { name: 'Formato Aa' }).click();
            const dialog = page.getByRole('dialog', { name: 'Editor de formato FicRol Plus' });
            const draft = dialog.getByLabel('Texto y formato');
            await dialog.getByText('Más opciones de formato').click();
            await dialog.getByLabel('Dirección del degradado de fondo').selectOption('135');
            await dialog.getByRole('button', { name: 'Aplicar fondo degradado' }).click();
            const formatted = '[bggradient=#9370db,#00bfa5,135]world[/bggradient]';
            assert.equal(await draft.inputValue(), formatted);
            const background = dialog.locator('.fxp-preview span[style*="background-image"]');
            assert.match(await background.evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient\(135deg/);
            await page.evaluate(() => document.addEventListener('keydown', event => {
                if (event.key.toLowerCase() === 'z') document.body.setAttribute('data-undo-leaked', 'true');
            }));
            await draft.press('Control+z');
            assert.equal(await draft.inputValue(), 'world');
            assert.equal(await composer.inputValue(), 'hello world');
            await draft.press('Control+Shift+z');
            assert.equal(await draft.inputValue(), formatted);
            await draft.fill('edited');
            await draft.press('Meta+z');
            assert.equal(await draft.inputValue(), formatted);
            await draft.press('Meta+Shift+z');
            assert.equal(await draft.inputValue(), 'edited');
            await dialog.locator('button[data-action=whole]').click();
            assert.equal(await draft.inputValue(), 'hello world');
            await draft.press('Control+z');
            assert.equal(await draft.inputValue(), 'edited');
            await dialog.getByRole('button', { name: 'Aplicar al campo' }).click();
            assert.equal(await composer.inputValue(), 'hello edited');
            assert.equal(await page.locator('body').getAttribute('data-undo-leaked'), null);
            await page.evaluate(markup => {
                const post = document.createElement('div');
                post.className = 'conversation clearfix';
                post.textContent = markup;
                document.body.append(post);
            }, formatted);
            const rendered = page.locator('.conversation .fxp-rendered span[style*="background-image"]');
            await rendered.waitFor();
            assert.match(await rendered.evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient\(135deg/);
        } finally { await page.close(); }
    }
});

test('small chat controls dock beside emoji and send in the active native toolbar', async () => {
    for (const bundle of [extension, webkit]) {
        const { page } = await fixture(bundle);
        try {
            await page.evaluate(() => {
                for (const id of ['chat-one', 'chat-two']) {
                    const chat = document.createElement('div');
                    chat.id = id;
                    chat.className = 'chat-form';
                    chat.style.width = '280px';
                    const toolbar = document.createElement('ul');
                    toolbar.className = 'x-form-tools clearfix';
                    toolbar.style.cssText = 'display:flex;align-items:center;list-style:none;padding:0';
                    for (const [className, label] of [['js_chat-colors-menu-toggle', 'Color'], ['js_emoji-menu-toggle', 'Emoji'], ['js_post-message', 'Enviar']] as const) {
                        const item = document.createElement('li');
                        item.className = className;
                        item.textContent = label;
                        if (className === 'js_post-message') item.style.marginLeft = 'auto';
                        toolbar.append(item);
                    }
                    chat.append(document.createElement('textarea'), toolbar);
                    document.body.append(chat);
                }
            });
            const first = page.locator('#chat-one textarea');
            await first.fill('hello world');
            await first.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(6, 11));
            const tools = page.locator('#chat-one .x-form-tools');
            const format = tools.getByRole('button', { name:'Formato Aa' });
            await format.waitFor();
            assert.equal(await page.locator('.fxp-launcher').isVisible(), false);
            assert.deepEqual(await tools.locator(':scope > li').evaluateAll((items: Element[]): string[] => items.map((item: Element): string => item.getAttribute('data-fxp-tool') ?? item.getAttribute('class') ?? '')),
                ['js_chat-colors-menu-toggle', 'js_emoji-menu-toggle', 'format', 'attach', 'js_post-message']);
            const send = await tools.locator('.js_post-message').boundingBox();
            const attach = await tools.getByRole('button', { name:'Adjuntar escena' }).boundingBox();
            assert.ok(send && attach && attach.x + attach.width <= send.x);
            await format.click();
            const dialog = page.getByRole('dialog', { name:'Editor de formato FicRol Plus' });
            await dialog.getByRole('button', { name:'Negrita' }).click();
            await dialog.getByRole('button', { name:'Aplicar al campo' }).click();
            assert.equal(await first.inputValue(), 'hello [b]world[/b]');
            const second = page.locator('#chat-two textarea');
            await second.fill('other chat');
            await page.locator('#chat-two .x-form-tools').getByRole('button', { name:'Adjuntar escena' }).click();
            const wizard = page.getByRole('dialog');
            await wizard.getByLabel('Enlace o ID de FicRol').fill('41');
            await wizard.getByRole('button', { name:'Insertar enlace' }).click();
            await wizard.waitFor({ state:'detached' });
            assert.match(await second.inputValue(), /https:\/\/ficrol\.com\/image\/41#fxp-img-v1/);
            assert.equal(await first.inputValue(), 'hello [b]world[/b]');
            assert.equal(await tools.locator('.fxp-chat-tool').count(), 0);
            await page.locator('input[name=nickname]').focus();
            await page.locator('.fxp-launcher').getByRole('button', { name:'Formato Aa' }).waitFor();
        } finally { await page.close(); }
    }
});

test('status composer retains only native attachment action and blocks formatting shortcuts', async () => {
    for (const bundle of [extension, webkit]) {
        const { page } = await fixture(bundle);
        try {
            await page.evaluate(() => {
                for (const id of ['status-one', 'status-two']) {
                    const publisher = document.createElement('div');
                    publisher.id = id;
                    publisher.className = 'x-form publisher';
                    const message = document.createElement('div');
                    message.className = 'publisher-message';
                    const wrapper = document.createElement('div');
                    wrapper.className = 'colored-text-wrapper';
                    const textarea = document.createElement('textarea');
                    textarea.value = 'A status';
                    wrapper.append(textarea);
                    message.append(wrapper);
                    const slider = document.createElement('div');
                    slider.className = 'publisher-slider';
                    const tabs = document.createElement('div');
                    tabs.className = 'publisher-tools-tabs';
                    const tools = document.createElement('ul');
                    tools.className = 'row';
                    const native = document.createElement('li');
                    native.className = 'col-md-6';
                    const original = document.createElement('div');
                    original.className = 'publisher-tools-tab js_publisher-tab';
                    original.textContent = 'Álbum';
                    native.append(original);
                    tools.append(native);
                    tabs.append(tools);
                    const publish = document.createElement('button');
                    publish.type = 'button';
                    publish.className = 'js_publisher-btn';
                    publish.textContent = 'Publicar';
                    publish.addEventListener('click', () => { publisher.dataset.published = 'yes'; });
                    slider.append(tabs, publish);
                    publisher.append(message, slider);
                    document.body.append(publisher);
                }
            });
            const first = page.locator('#status-one');
            const second = page.locator('#status-two');
            const menu = first.locator('.publisher-tools-tabs > ul');
            await menu.getByRole('button', { name:'Adjuntar escena' }).waitFor();
            assert.equal(await menu.locator(':scope > li').count(), 2);
            assert.equal(await menu.getByRole('button', { name:'Formato Aa' }).count(), 0);
            const field = first.locator('textarea');
            await field.focus();
            await field.evaluate((editor: HTMLTextAreaElement) => editor.setSelectionRange(2, 8));
            await page.locator('.fxp-launcher').waitFor({ state:'hidden' });
            await field.press('Alt+Shift+f');
            assert.equal(await page.getByRole('dialog').count(), 0);
            assert.equal(await field.inputValue(), 'A status');
            await second.getByRole('button', { name:'Adjuntar escena' }).click();
            const wizard = page.getByRole('dialog');
            await wizard.getByLabel('Enlace o ID de FicRol').fill('41');
            await wizard.getByRole('button', { name:'Insertar enlace' }).click();
            await wizard.waitFor({ state:'detached' });
            assert.match(await second.locator('textarea').inputValue(), /https:\/\/ficrol\.com\/image\/41#fxp-img-v1/);
            assert.equal(await field.inputValue(), 'A status');
            assert.equal(await first.getAttribute('data-published'), null);
            assert.equal(await second.getAttribute('data-published'), null);
            await menu.evaluate(list => {
                for (const item of list.querySelectorAll('.fxp-publisher-tool')) item.remove();
            });
            await menu.getByRole('button', { name:'Adjuntar escena' }).waitFor();
            assert.equal(await menu.locator('.fxp-publisher-tool').count(), 1);
        } finally { await page.close(); }
    }
});

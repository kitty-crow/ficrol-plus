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
const header = '<header class="main-header"><div class="navbar-wrapper"><ul><li class="dropdown"><a class="user-menu">Avatar</a><div class="dropdown-menu"><a class="dropdown-item" href="/character/Kitty">Ver perfil</a></div></li></ul></div></header>';
const uploaded = 'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/photos/2026/12/new.png';
const main = '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body>' +
    header + '<a class="post-author" href="/character/Kitty">Kitty¤1C9370DBB¤</a>' +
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
const albumLink = '<a href="/Kitty/album/7">FicRolPlus</a>';
const album = '<h2>FicRolPlus</h2><i title="Compartido con: Solo yo"></i>' +
    '<a class="js_lightbox" data-id="41" href="/image/41" data-image="' + photo + '">Old photo</a>';
const newPhoto = '<div class="card"><a class="js_lightbox" data-id="42" href="/image/42" data-image="' + uploaded + '">New photo</a>' +
    `<button onclick="this.textContent='Mostrar en el perfil';window.parent.document.body.dataset.photoControlClicked='42'">Ocultar del perfil</button></div>`;
function nativeHome(config: FixtureConfig): string {
    return '<div class="publisher"><div class="publisher-message"><textarea></textarea></div>' +
        '<div role="button" class="js_publisher-tab" data-tab="album" aria-label="Crear/Elegir álbum">Crear/Elegir álbum</div>' +
        '<select class="js_publisher-album-select"><option value="">Muro del perfil</option>' +
        (config.existing ? '<option value="7">FicRolPlus</option>' : '') + '<option value="new">+ Crear nuevo álbum...</option></select>' +
        '<input class="js_publisher-album-title" type="text"><div class="js_publisher-privacy" data-value="public">' +
        (config.canSelectPrivacy ? `<button type="button" data-value="me" data-title="Post: Sólo yo" onclick="this.parentElement.dataset.value='me'">Solo yo</button>` : '') +
        '</div><form><div class="js_publisher-tab" data-tab="photos" aria-label="Subir escenas de rol">' +
        `<input name="file[]" type="file" accept="image/*" onchange="document.querySelector('.publisher-attachments').innerHTML='<ul><li class=&quot;item deletable&quot; data-src=&quot;photos/2026/12/new.png&quot;>Preview</li></ul>';window.parent.document.body.dataset.uploadHidden=String(this.form.querySelector('[name=hide]')?.checked||false);window.parent.document.body.dataset.uploadNsfw=String(this.form.querySelector('[name=nsfw]')?.checked||false)"></div>` +
        (config.withFlag ? '<label><input type="checkbox" name="hide">Ocultar del perfil</label><label><input type="checkbox" name="nsfw">+18</label>' : '') +
        '</form><div class="publisher-attachments"></div><button class="js_publisher-btn js_publisher" aria-label="Publicar" type="button" ' +
        `onclick="fetch('/test-publish',{method:'POST',body:new URLSearchParams({title:document.querySelector('.js_publisher-album-title').value,privacy:document.querySelector('.js_publisher-privacy').dataset.value,album:document.querySelector('.js_publisher-album-select').value})}).then(()=>{document.querySelector('.publisher-attachments').replaceChildren()})">Publicar</button></div>`;
}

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

interface FixtureConfig { existing: boolean; privateAlbum: boolean; canSelectPrivacy: boolean; withFlag: boolean; canHide: boolean; matchingPath: boolean }
const DEFAULT_FIXTURE: FixtureConfig = { existing:false, privateAlbum:true, canSelectPrivacy:true, withFlag:false, canHide:true,matchingPath:true };
async function fixture(bundle: string, config: FixtureConfig = DEFAULT_FIXTURE): Promise<Fixture> {
    let published = false;
    const existing = config.existing ?? false;
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    const creations: URLSearchParams[] = [];
    const photoRequests: string[] = [];
    await page.context().addCookies([{ name: 'synthetic-session', value: 'example', url: origin }]);
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.href === photo || url.href === uploaded) {
            await route.fulfill({ status:200, contentType:'image/png', body:png });
            return;
        }
        if (url.origin !== origin) { await route.abort(); return; }
        if (/^\/image\/\d+$/.test(url.pathname)) {
            const id = url.pathname.split('/').at(-1) ?? '';
            photoRequests.push(route.request().headers().cookie ?? '');
            await route.fulfill({ contentType: 'text/html; charset=utf-8', body: id === '99' ? '<html>Private</html>' : header + await publicPhoto(id) });
            return;
        }
        if (url.pathname === '/character/Kitty/albums') {
            await route.fulfill({ contentType:'text/html; charset=utf-8', body:'<body>' + header + (existing || published ? albumLink : '') + '</body>' }); return;
        }
        if (url.pathname === '/') {
            await route.fulfill({ contentType:'text/html; charset=utf-8', body:'<body>' + header + nativeHome(config) + '</body>' }); return;
        }
        if (url.pathname === '/test-publish' && route.request().method() === 'POST') {
            creations.push(new URLSearchParams(route.request().postData() ?? ''));
            published = true;
            await route.fulfill({ body:'ok' }); return;
        }
        if (url.pathname === '/Kitty/album/7') {
            const content = config.privateAlbum === false ? album.replace('Solo yo','Público') : album;
            const controls = config.canHide === false ? newPhoto.replace(/<button.*?<\/button>/,'') : newPhoto;
            const added = config.matchingPath ? controls : controls.replace(uploaded,photo);
            await route.fulfill({ contentType:'text/html; charset=utf-8', body:'<body>' + header + content + (published ? added : '') + '</body>' }); return;
        }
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
            await page.evaluate(() => {
                const holder = document.createElement('button');
                const name = document.createElement('span');
                name.className = 'chat-sidebar-name-text';
                name.textContent = 'Kitty¤1B¤';
                holder.append(name); document.body.append(holder);
                const chat = document.createElement('div');
                chat.className = 'conversation clearfix';
                chat.innerHTML = '<div class="message-text">¤1I¤FXN¤0¤ [b]BB[/b]</div><div class="message-text-plain x-hidden">Kitty¤1B¤</div>';
                document.body.append(chat);
            });
            await page.locator('.chat-sidebar-name-text strong').waitFor();
            await page.locator('.message-text em').waitFor();
            assert.equal(await page.locator('.message-text em').textContent(),'FXN');
            assert.equal(await page.locator('.message-text strong').textContent(),'BB');
            assert.equal(await page.locator('.message-text-plain').textContent(),'Kitty¤1B¤');
            await page.locator('.conversation').first().evaluate(node => node.remove());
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

test('fullscreen history formats newly inserted messages and preserves native content', async () => {
    for (const bundle of [extension, webkit]) {
        const { page } = await fixture(bundle);
        try {
            await page.evaluate(reference => {
                const panel = document.createElement('section');
                panel.className = 'panel-messages';
                panel.innerHTML = '<div class="chat-conversations js_scroller"><ul>' +
                    '<li><div class="conversation"><div class="conversation-body">' +
                    '<div class="conversation-actions"><button>[b]Edit[/b]</button></div>' +
                    '<div class="text"><div class="message-text">[gradient=#123456,#654321]First<br>\nSecond[/gradient] ' +
                    '<a href="/character/example">Mention</a> <img class="sticker" alt="Sticker">' +
                    '<a class="scene" href="' + reference + '">Scene</a></div>' +
                    '<div class="message-text-plain x-hidden">[b]Original[/b]</div></div>' +
                    '<div class="time">[i]Now[/i]</div></div></div></li>' +
                    '<li><div class="message-content">¤1I¤First<br>Second¤0¤</div></li>' +
                    '<li><div class="unclassified">[u]Later[/u]</div></li>' +
                    '</ul></div>';
                document.body.append(panel);
            }, uploaded + '#fxp-img-v2');
            const history = page.locator('.panel-messages .chat-conversations');
            const gradient = history.locator('.fxp-gradient');
            await gradient.waitFor();
            assert.equal(await gradient.textContent(), 'First\nSecond');
            assert.equal(await gradient.evaluate(node => getComputedStyle(node).whiteSpace), 'pre-wrap');
            assert.equal(await history.locator('.message-content em').textContent(), 'First\nSecond');
            assert.equal(await history.locator('.message-text-plain').textContent(), '[b]Original[/b]');
            assert.equal(await history.locator('.conversation-actions button').textContent(), '[b]Edit[/b]');
            assert.equal(await history.locator('.time').textContent(), '[i]Now[/i]');
            assert.equal(await history.locator('a[href="/character/example"]').textContent(), 'Mention');
            assert.equal(await history.locator('.sticker').count(), 1);
            const image = history.locator('.fxp-attachment img');
            await image.waitFor();
            assert.equal(await image.getAttribute('src'), uploaded);
            await image.click();
            const modal = page.getByRole('dialog', {name:'Vista previa de escena'});
            await modal.waitFor();
            await modal.getByRole('button', {name:'Cerrar'}).click();
            await history.locator('.unclassified').evaluate(node => { node.setAttribute('class','message-text'); });
            await history.locator('.message-text u').waitFor();
            assert.equal(await history.locator('.message-text u').textContent(), 'Later');
            // Publication restrictions still apply to messages with ordinary line breaks.
            assert.equal(await page.locator('.post-text em').count(), 0);
        } finally { await page.close(); }
    }
});

test('resolved direct and legacy scenes open a modal with separate original and download actions', async () => {
    for (const bundle of [extension,webkit]) {
        const { page } = await fixture(bundle);
        try {
            await page.setViewportSize({width:360,height:640});
            await page.evaluate(reference => {
                const message = document.createElement('div');
                message.className = 'conversation clearfix';
                message.textContent = reference;
                document.body.append(message);
            }, uploaded + '#fxp-img-v2');
            const direct = page.locator('.conversation .fxp-attachment img');
            const legacy = page.locator('.post-text .fxp-attachment img');
            const modal = page.getByRole('dialog',{name:'Vista previa de escena'});
            const url = page.url();
            for (const [image,path,filename] of [[direct,uploaded,'new.png'],[legacy,photo,'test.png']] as const) {
                await image.waitFor();
                await image.click();
                await modal.waitFor();
                assert.equal(page.url(),url);
                assert.equal(page.context().pages().length,1);
                assert.equal(await modal.locator('img').getAttribute('src'),path);
                assert.equal(await modal.getByRole('link',{name:'Ver original'}).getAttribute('href'),path);
                assert.equal(await modal.getByRole('link',{name:'Ver original'}).getAttribute('target'),'_blank');
                assert.equal(await modal.getByRole('link',{name:'Descargar'}).getAttribute('href'),path);
                assert.equal(await modal.getByRole('link',{name:'Descargar'}).getAttribute('download'),filename);
                const bounds = await modal.boundingBox();
                assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 360 && bounds.y + bounds.height <= 640);
                await page.keyboard.press('Escape');
                await modal.waitFor({state:'detached'});
                await image.click();
                await modal.getByRole('button',{name:'Cerrar'}).click();
                await modal.waitFor({state:'detached'});
            }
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
        await dialog.getByText('Usar una escena existente', { exact:true }).click();
        await dialog.getByLabel('Enlace de imagen o ID de FicRol').fill('41');
        await dialog.getByRole('button', { name: 'Insertar enlace' }).click();
        await dialog.waitFor({ state: 'detached' });
        assert.match(await composer.inputValue(), /https:\/\/ficrol\.com\/image\/41#fxp-img-v1/);
        assert.equal(await page.locator('.post-text').count(), 2);
    } finally { await page.close(); }
});

test('one upload action inserts the actual CDN path into the original draft without touching photo controls', async () => {
    for (const bundle of [extension,webkit]) {
        for (const existing of [false,true]) {
            const { page, creations } = await fixture(bundle,{ ...DEFAULT_FIXTURE, existing, withFlag:existing, canHide:existing });
            try {
                const composer = page.locator(existing ? '.comment-form textarea' : '.chat-form textarea');
                await composer.fill('Mi turno');
                await page.getByRole('button',{ name:'Adjuntar escena' }).click();
                const dialog = page.getByRole('dialog');
                await dialog.getByLabel('Imagen',{ exact:true }).setInputFiles({ name:'test.png',mimeType:'image/png',buffer:png });
                assert.equal(creations.length,0);
                await dialog.getByRole('button',{ name:'Subir imagen' }).click();
                await dialog.waitFor({ state:'detached' });
                assert.equal(creations.length,1);
                const created = creations[0] ?? null;
                assert.ok(created);
                assert.equal(created.get('privacy'),'me');
                assert.equal(created.get('album'),existing ? '7' : 'new');
                if (!existing) assert.equal(created.get('title'),'FicRolPlus');
                assert.equal(await page.locator('body').getAttribute('data-photo-control-clicked'),null);
                assert.equal(await page.locator('body').getAttribute('data-upload-hidden'),'false');
                assert.equal(await page.locator('body').getAttribute('data-upload-nsfw'),'false');
                assert.equal((await composer.inputValue()).trim(),'Mi turno ' + uploaded + '#fxp-img-v2');
                // Simulate the site echoing the sent text as a link; the CDN deliberately lacks CORS.
                await page.evaluate(reference => {
                    const message = document.createElement('div');
                    message.className = 'conversation clearfix';
                    const link = document.createElement('a');
                    link.href = reference;
                    link.textContent = reference;
                    message.append(link);
                    document.body.append(message);
                }, uploaded + '#fxp-img-v2');
                const image = page.locator('.conversation .fxp-attachment img');
                await image.waitFor();
                await page.waitForFunction(() => {
                    const image = document.querySelector<HTMLImageElement>('.conversation .fxp-attachment img');
                    return image && image.naturalWidth > 0;
                });
                assert.equal(await image.getAttribute('src'),uploaded);
                assert.equal(await page.locator('.conversation .fxp-attachment').getAttribute('href'),uploaded);
            } finally { await page.close(); }
        }
    }
});

test('an existing direct scene path can be inserted in a chat without reuploading', async () => {
    const { page, creations } = await fixture(extension);
    try {
        const composer = page.locator('.chat-form textarea');
        await composer.fill('Mi turno');
        await page.getByRole('button',{ name:'Adjuntar escena' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByText('Usar una escena existente',{ exact:true }).click();
        await dialog.getByLabel('Enlace de imagen o ID de FicRol').fill(uploaded);
        await dialog.getByRole('button',{ name:'Insertar enlace' }).click();
        await dialog.waitFor({ state:'detached' });
        assert.equal(creations.length,0);
        assert.equal((await composer.inputValue()).trim(),'Mi turno ' + uploaded + '#fxp-img-v2');
    } finally { await page.close(); }
});

test('nickname formatting, FXN syntax, theme, modal bounds and restricted fields', async () => {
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
            assert.equal(await dialog.getByLabel('Sintaxis').inputValue(),'name');
            assert.equal(await dialog.getByLabel('Sintaxis').locator('option').count(),1);
            await dialog.getByRole('button', { name:'Negrita' }).click();
            assert.equal(await dialog.getByLabel('Texto y formato').inputValue(), 'Hello Kitty¤1B¤');
            assert.equal(await dialog.locator('.fxp-preview strong').textContent(), 'Hello Kitty');
            const bounds = await dialog.boundingBox();
            assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 320 && bounds.y + bounds.height <= 500);
            assert.equal(await dialog.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(220, 239, 252)');
            await dialog.getByRole('button', { name:'Aplicar al campo' }).click();
            assert.equal(await title.inputValue(), 'Hello Kitty¤1B¤');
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

test('unverified album privacy or mismatched image path never inserts an image', async () => {
    const cases = [
        { config:{ ...DEFAULT_FIXTURE, existing:true, privateAlbum:false }, message:'El álbum no indica', expected:0 },
        { config:{ ...DEFAULT_FIXTURE, canSelectPrivacy:false }, message:'No se pudo confirmar Solo yo', expected:0 },
        { config:{ ...DEFAULT_FIXTURE, privateAlbum:false }, message:'El álbum no indica', expected:1 },
        { config:{ ...DEFAULT_FIXTURE, matchingPath:false }, message:'No se pudo identificar', expected:1 }
    ];
    for (const item of cases) {
        const { page, creations } = await fixture(extension,item.config);
        try {
            const comment = page.locator('.comment-form textarea');
            await comment.fill('Mi turno');
            await page.getByRole('button',{ name:'Adjuntar escena' }).click();
            const dialog = page.getByRole('dialog');
            await dialog.getByLabel('Imagen',{ exact:true }).setInputFiles({ name:'test.png',mimeType:'image/png',buffer:png });
            await dialog.getByRole('button',{ name:'Subir imagen' }).click();
            await dialog.getByText(item.message,{ exact:false }).waitFor();
            assert.equal(creations.length,item.expected);
            assert.equal(await comment.inputValue(),'Mi turno');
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
            await wizard.getByText('Usar una escena existente', { exact:true }).click();
            await wizard.getByLabel('Enlace de imagen o ID de FicRol').fill('41');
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
            await wizard.getByText('Usar una escena existente', { exact:true }).click();
            await wizard.getByLabel('Enlace de imagen o ID de FicRol').fill('41');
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

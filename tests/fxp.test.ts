import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backgroundGradient, directImageReference, markedDirectImage, imageReference, markedPhotoId, parseMarkup, photoId, removeFormatting, wrappers } from '../src/features/fxp/protocol.ts';
import { formatName, nameWrappers, parseNames, removeNameFormatting } from '../src/features/fxp/names.ts';
import { safePhotoURL } from '../src/features/fxp/photos.ts';
import { albumListURL, albumLocation, characterName } from '../src/features/attachments/album.ts';

test('nested FXP marks produce typed, validated nodes', () => {
    const result = parseMarkup('Hello [color=#AB12CD][b]Kitty[/b][/color]!');
    assert.deepEqual(result, { changed: true, nodes: [
        { kind: 'text', text: 'Hello ' },
        { kind: 'mark', mark: 'color', value: '#ab12cd', children: [
            { kind: 'mark', mark: 'b', value: '', children: [{ kind: 'text', text: 'Kitty' }] }
        ] },
        { kind: 'text', text: '!' }
    ] });
    assert.equal(parseMarkup('[gradient=#112233,#445566]Name[/gradient]').changed, true);
    assert.equal(parseMarkup('[font=serif]Text[/font]').changed, true);
    assert.equal(parseMarkup('[spoiler]Text[/spoiler]', false).changed, false);
});

test('malformed, unsafe, oversized and excessive-depth markup is literal', () => {
    for (const raw of ['[color=url(javascript:alert(1))]X[/color]', '[b]Unclosed',
        '[gradient=red,blue]Text[/gradient]', '[font=var(--x)]Text[/font]',
        '[b]'.repeat(9) + 'X' + '[/b]'.repeat(9), 'x'.repeat(32769)]) {
        const result = parseMarkup(raw);
        assert.deepEqual(result, { nodes: [{ kind: 'text', text: raw }], changed: false });
    }
});

test('image references preserve a clickable non-extension fallback and are ignored in nicknames', () => {
    const reference = imageReference('12345');
    assert.equal(reference, 'https://ficrol.com/image/12345#fxp-img-v1');
    assert.equal(markedPhotoId(reference), '12345');
    assert.equal(markedPhotoId('https://ficrol.com/image/12345'), null);
    assert.deepEqual(parseMarkup(reference).nodes, [{ kind: 'image', id: '12345' }]);
    assert.deepEqual(parseMarkup('[fp:img:12345]').nodes, [{ kind: 'image', id: '12345' }]);
    assert.equal(parseMarkup(reference, false).changed, false);
    for (const raw of ['https://evil.example/image/1', 'https://ficrol.com.evil.example/image/1',
        'https://user@ficrol.com/image/1', 'https://ficrol.com/image/1?token=secret', '0', '0001']) {
        assert.equal(photoId(raw), null);
    }
});

test('public photo URLs are restricted to the observed FicRol photo CDN and raster assets', () => {
    const valid = 'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/photos/2025/05/ficrol_post_photo_123.webp';
    assert.equal(safePhotoURL(valid), valid);
    for (const raw of ['https://example.com/image.png', 'javascript:alert(1)', 'data:image/png;base64,abc',
        'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/photos/a.svg',
        'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/photos/a.png?token=secret',
        'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/logos/a.webp']) {
        assert.equal(safePhotoURL(raw), null);
    }
});

test('album navigation only permits FicRol character and album routes', () => {
    assert.equal(characterName('Kitty_Crow'), 'Kitty_Crow');
    assert.equal(characterName('https://ficrol.com/character/Kitty_Crow/images'), 'Kitty_Crow');
    assert.equal(albumListURL('Kitty_Crow'), 'https://ficrol.com/character/Kitty_Crow/albums');
    assert.deepEqual(albumLocation('https://ficrol.com/Kitty_Crow/album/42'), {
        character: 'Kitty_Crow', id: '42', url: 'https://ficrol.com/Kitty_Crow/album/42'
    });
    assert.equal(characterName('https://evil.example/character/Kitty_Crow'), null);
    assert.equal(albumLocation('https://evil.example/Kitty_Crow/album/42'), null);
});

test('BB colour alias and allowlisted HTML/XML syntax share safe typed formatting', () => {
    const result = parseMarkup('[colour=#112233]<strong>Kitty</strong>[/color]');
    assert.deepEqual(result.nodes, [{ kind:'mark', mark:'color', value:'#112233', children:[
        { kind:'mark', mark:'b', value:'', children:[{ kind:'text', text:'Kitty' }] }
    ] }]);
    assert.deepEqual(parseMarkup('<font colour="#aabbcc">Name</font>').nodes, [
        { kind:'mark', mark:'color', value:'#aabbcc', children:[{ kind:'text', text:'Name' }] }
    ]);
    assert.equal(parseMarkup('<span style="font-size: 24px;">Nice</span>').changed, true);
    for (const raw of ['<b onclick="alert(1)">bad</b>', '<img src=x onerror=alert(1)>',
        '<span style="color:red; background:url(https://evil.example)">X</span>',
        '<font color="red">X</font>', '<script>bad</script>', '<b>Mixed[/b]']) {
        assert.equal(parseMarkup(raw).changed, false, raw);
    }
});

test('background gradients are validated and round-trip through both markup syntaxes', () => {
    const value = '#112233,#445566,135';
    for (const syntax of ['bb', 'xml'] as const) {
        const [open, close] = wrappers('bggradient', value, syntax);
        const markup = open + 'Kitty' + close;
        assert.deepEqual(parseMarkup(markup, false).nodes, [
            { kind: 'mark', mark: 'bggradient', value, children: [{ kind: 'text', text: 'Kitty' }] }
        ]);
        assert.equal(removeFormatting(markup), 'Kitty');
    }
    assert.equal(backgroundGradient('#112233,#445566'), 'linear-gradient(90deg,#112233,#445566)');
    assert.equal(parseMarkup('<span style="background:linear-gradient(135deg, #112233, #445566)">Kitty</span>').changed, true);
    for (const raw of ['[bggradient=#112233,#445566,999]X[/bggradient]',
        '[bggradient=#112233,url(https://evil.example)]X[/bggradient]',
        '[bggradient=#112233,#445566,90,90]X[/bggradient]',
        '<span style="background-image:url(https://evil.example)">X</span>',
        '<span style="background-image:linear-gradient(90deg,#112233,#445566);color:red">X</span>']) {
        assert.equal(parseMarkup(raw).changed, false);
    }
});

test('publication mode preserves formatting tokens while still displaying image references', () => {
    const raw = '[b]Story[/b] <i>role</i> [fp:img:41]';
    assert.deepEqual(parseMarkup(raw, true, false), { changed:true, nodes:[
        { kind:'text', text:'[b]Story[/b] <i>role</i> ' },
        { kind:'image', id:'41' }
    ] });
    assert.equal(parseMarkup('[bggradient=#112233,#445566]Text[/bggradient]', true, false).changed, false);
});

test('FXN supports whole names, combinations and paired chat selections', () => {
    assert.equal(formatName('Kitty','b',''),'Kitty¤1B¤');
    assert.equal(formatName('Kitty¤1B¤','b',''),'Kitty');
    const name = formatName('Kitty¤1B¤','color','#9370db');
    assert.equal(name,'Kitty¤1BC9370DB¤');
    assert.equal(removeNameFormatting(name),'Kitty');
    assert.deepEqual(parseNames(name).nodes,[{ kind:'mark', mark:'b',value:'',children:[
        { kind:'mark',mark:'color',value:'#9370db',children:[{kind:'text',text:'Kitty'}] }
    ] }]);
    const [open,close] = nameWrappers('gradient','#9370db,#00bfa5');
    assert.equal(removeNameFormatting('Hello ' + open + 'Kitty' + close + '!'),'Hello Kitty!');
    assert.equal(removeNameFormatting('Katherine¤1B¤ Crow¤1I¤'),'Katherine Crow');
    for (const literal of ['¤1B¤','Kitty¤1X¤','Kitty¤1C123¤','Kitty¤1BB¤','Kitty¤1B','Hello ¤ currency']) {
        assert.equal(parseNames(literal).changed,false,literal);
    }
});
test('direct media references use only uncredentialled FicRol CDN raster URLs', () => {
    const url = 'https://ficrol.nyc3.cdn.digitaloceanspaces.com/uploads/photos/2026/12/a.webp';
    const reference = directImageReference(url);
    assert.ok(reference);
    assert.equal(markedDirectImage(reference),url);
    assert.deepEqual(parseMarkup(reference).nodes,[{ kind:'direct-image',url }]);
    assert.equal(parseMarkup(reference,false).changed,false);
    assert.equal(removeFormatting(reference),reference);
    assert.equal(directImageReference(url+'?secret=abc'),null);
    assert.equal(markedDirectImage('https://example.com/a.png#fxp-img-v2'),null);
});

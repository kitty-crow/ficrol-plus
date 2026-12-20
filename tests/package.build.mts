import { decodeJSON, jsonField } from '../src/core/json.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);

test('both bundles preserve the supplied SVG and the manifest has portable PNG icons', async () => {
    const original = await readFile(new URL('assets/ficrol-plus.svg', root));
    const extension = await readFile(new URL('dist/extension/icons/ficrol-plus.svg', root));
    const embedded = await readFile(new URL('dist/webkit/ficrol-plus.svg', root));
    assert.deepEqual(extension, original);
    assert.deepEqual(embedded, original);
    const manifest = decodeJSON(await readFile(new URL('dist/extension/manifest.json', root), 'utf8'));
    const icons = jsonField(manifest, 'icons');
    for (const size of [16, 32, 48, 128, 256]) {
        const path = jsonField(icons, String(size));
        assert.equal(path, 'icons/ficrol-plus-' + size + '.png');
        if (typeof path !== 'string') throw new Error('Invalid icon path');
        const image = await readFile(new URL('dist/extension/' + path, root));
        const metadata = await sharp(image).metadata();
        assert.equal(metadata.format, 'png');
        assert.equal(metadata.width, size);
        assert.equal(metadata.height, size);
        assert.equal(metadata.hasAlpha, true);
    }
});

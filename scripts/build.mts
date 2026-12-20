import { build } from 'esbuild';
import sharp from 'sharp';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const metadata = await import('../package.json', { with: { type: 'json' } });
const version = metadata.default.version;
if (typeof version !== 'string') throw new Error('Invalid manifest version in package.json');
const logo = await readFile(join(root, 'assets', 'ficrol-plus.svg'));
const logoDataURL = 'data:image/svg+xml;base64,' + logo.toString('base64');
const iconSizes = [16, 32, 48, 128, 256] as const;
const icons = Object.fromEntries(iconSizes.map(size => [size, 'icons/ficrol-plus-' + size + '.png']));
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await mkdir(join(dist, 'extension'));
await mkdir(join(dist, 'extension', 'icons'));
await mkdir(join(dist, 'webkit'));

await Promise.all([
    build({
        absWorkingDir: root,
        entryPoints: {
            'extension/content': 'src/platforms/extension-entry.ts',
            'webkit/ficrol-plus': 'src/platforms/webkit-entry.ts'
        },
        outdir: dist,
        bundle: true,
        platform: 'browser',
        format: 'iife',
        target: 'es2022',
        minify: true,
        legalComments: 'linked',
        define: {
            FICROL_PLUS_VERSION: JSON.stringify(version),
            FICROL_PLUS_LOGO: JSON.stringify(logoDataURL),
            'process.env.NODE_ENV': JSON.stringify('production')
        }
    }),
    ...iconSizes.map(size => sharp(logo).resize(size, size).png().toFile(join(dist, 'extension', 'icons', 'ficrol-plus-' + size + '.png'))),
    writeFile(join(dist, 'extension', 'icons', 'ficrol-plus.svg'), logo),
    writeFile(join(dist, 'webkit', 'ficrol-plus.svg'), logo)
]);

// One portable WebExtension manifest; no browser-specific APIs or background workers.
const manifest = {
    manifest_version: 3,
    name: 'FicRol Plus!',
    version,
    description: 'Local nickname and chat personalisation, public image attachments and interface improvements for FicRol.',
    icons,
    content_scripts: [{
        matches: ['https://ficrol.com/*'],
        js: ['content.js'],
        run_at: 'document_idle',
        all_frames: false
    }]
};
await writeFile(join(dist, 'extension', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Built dist/extension and dist/webkit/ficrol-plus.js');

import { build } from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const metadata: unknown = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
if (typeof metadata !== 'object' || metadata === null || !('version' in metadata) || typeof metadata.version !== 'string') {
    throw new Error('Invalid manifest version in package.json');
}
const version = metadata.version;
await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, 'extension'), { recursive: true });
await mkdir(join(dist, 'webkit'), { recursive: true });

await build({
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
        'process.env.NODE_ENV': JSON.stringify('production')
    }
});

// One portable WebExtension manifest; no browser-specific APIs or background workers.
const manifest = {
    manifest_version: 3,
    name: 'FicRol Plus!',
    version,
    description: 'Optional, client-side enhancements for FicRol.',
    content_scripts: [{
        matches: ['https://ficrol.com/*'],
        js: ['content.js'],
        run_at: 'document_idle',
        all_frames: false
    }]
};
await writeFile(join(dist, 'extension', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Built dist/extension and dist/webkit/ficrol-plus.js');

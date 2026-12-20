import { mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const guard = join(root, 'vendor', 'code-guards');
const cache = process.env.FICROL_PLUS_GUARDS_CACHE ?? join(root, '.cache', 'code-guards');
const cli = join(guard, 'dist', 'src', 'cli.js');
mkdirSync(cache, { recursive: true });
if (!existsSync(join(guard, 'package.json'))) {
    throw new Error('Code Guards submodule missing. Run npm run guards:setup.');
}
function ensureBuilt(): void {
    if (existsSync(cli)) return;
    const build = spawnSync(process.execPath, [join(guard, 'node_modules', 'typescript', 'bin', 'tsc'),
        '-p', join(guard, 'tsconfig.build.json')], { cwd: guard, stdio: 'inherit' });
    if (build.status !== 0) process.exit(build.status ?? 1);
}
ensureBuilt();
const args = [
    cli, 'all', '--project', join(root, 'tsconfig.json'), '--strict', '--include-tests', '--progress',
    '--native-cpu', '--accelerate', 'cache,batch,parallel', '--batch-size', '4', '--concurrency', '4',
    '--inference-cache-dir', join(cache, 'windows'), ...process.argv.slice(2)
];
const run = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CODE_GUARDS_MODEL_CACHE: join(cache, 'models'), HF_HOME: join(cache, 'huggingface'),
        CODE_GUARDS_WEBGPU_PYTHON: process.env.CODE_GUARDS_WEBGPU_PYTHON ?? 'python3' }
});
const error = run.error ?? null;
if (error) throw error;
process.exit(run.status ?? 1);

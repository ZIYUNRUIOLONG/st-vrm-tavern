// 构建：src/shell.js → dist/vrm-tavern.js（酒馆助手脚本单文件）
// 用法：node scripts/build.mjs
import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

await build({
    entryPoints: [resolve(root, 'src/shell.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'VRMTavern',
    target: 'es2020',
    outfile: resolve(root, 'dist/vrm-tavern.js'),
    legalComments: 'none',
});

// 主程序单独放（由 assets 托管，不打进脚本）
await mkdir(resolve(root, 'assets-template/web'), { recursive: true });
try {
    await copyFile(resolve(root, 'src/core/vrm-core.html'), resolve(root, 'assets-template/web/vrm-core.html'));
} catch { /* P0 尚未拆出主程序，跳过 */ }

console.log('built dist/vrm-tavern.js');

import { execFileSync } from 'node:child_process';
import { mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { initPlugin } from './packages/plugin-cli/dist/index.js';

if (existsSync('kit')) throw new Error('Move your existing kit directory before generating a new one.');
mkdirSync('kit/vendor', { recursive: true });
for (const name of ['contract', 'sdk', 'cli']) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '-w', '@netcatty/plugin-' + name, '--pack-destination', 'kit/vendor'], { stdio: 'inherit' });
}
process.chdir('kit');
await initPlugin('starter', { id: 'org.example.counter', name: 'Click Counter' });
copyFileSync('../LICENSE', 'LICENSE');
copyFileSync('../README.md', 'README.md');

// Build a Windows host that can use an existing Rich4 installation without npm or Vite.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { build } from 'vite';

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('请使用 Windows x64 版 Node.js 打包。');
const nodeDir = [dirname(process.execPath), process.env.NVM_SYMLINK].find(dir =>
  dir && existsSync(join(dir, 'node.exe')) && existsSync(join(dir, 'LICENSE')));
if (!nodeDir) throw new Error('打包需要同一目录下的 Windows x64 node.exe 和 LICENSE。');

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const files = {};
const sources = {};
function addTree(target, dir, dest) {
  for (const file of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, file.name), key = dest + '/' + file.name;
    if (file.isDirectory()) addTree(target, path, key);
    else if (file.isFile()) target[key] = readFileSync(path);
  }
}

// Only Vite's outputs go into web/. In particular, never follow the public/assets junctions.
const { output } = await build({ mode: 'lan', build: { copyPublicDir: false, write: false } });
for (const item of output) {
  const data = item.type === 'chunk' ? item.code : item.source;
  files['runtime/web/' + item.fileName] = typeof data === 'string' ? strToU8(data) : data;
}
files['runtime/node.exe'] = readFileSync(join(nodeDir, 'node.exe'));
files['runtime/LICENSE-node.txt'] = readFileSync(join(nodeDir, 'LICENSE'));
for (const file of ['scripts/lan.mjs', 'desktop/lan-relay.cjs']) {
  files['runtime/' + file] = sources['game/' + file] = readFileSync(file);
}
for (const name of ['ws', 'sirv', '@polka/url', 'totalist', 'mrmime']) {
  addTree(files, 'node_modules/' + name, 'runtime/node_modules/' + name);
}

// Keep the corresponding project source and notices out of the web server.
for (const file of ['LICENSE', 'THIRD_PARTY.md', 'README.md']) sources[file] = readFileSync('../' + file);
for (const file of ['package.json', 'package-lock.json', 'index.html', 'vite.config.ts', 'tsconfig.json', 'scripts/package-lan.mjs', 'scripts/lan-readme.txt']) {
  sources['game/' + file] = readFileSync(file);
}
addTree(sources, 'src', 'game/src');
files['source.zip'] = zipSync(sources);
files['LICENSE'] = sources.LICENSE;
files['THIRD_PARTY.md'] = sources['THIRD_PARTY.md'];
for (const [path, meta] of Object.entries(JSON.parse(readFileSync('package-lock.json', 'utf8')).packages)) {
  if (!path || meta.dev || !existsSync(path)) continue;
  for (const file of readdirSync(path, { withFileTypes: true })) {
    if (!/license|notice|copying/i.test(file.name)) continue;
    const key = 'licenses/' + path.slice('node_modules/'.length) + '/' + file.name;
    if (file.isDirectory()) addTree(files, join(path, file.name), key);
    else if (file.isFile()) files[key] = readFileSync(join(path, file.name));
  }
}

files['启动局域网.cmd'] = strToU8([
  '@echo off', 'chcp 65001 >nul', 'pushd "%~dp0"',
  'runtime\\node.exe runtime\\scripts\\lan.mjs --portable "%~1"',
  'if errorlevel 1 pause', 'popd', '',
].join('\r\n'));
files['使用说明.txt'] = strToU8('\uFEFF' + readFileSync('scripts/lan-readme.txt', 'utf8'));
const name = 'Rich4-' + pkg.version + '-windows-x64.zip';
const zip = 'release/' + name;
mkdirSync('release', { recursive: true });
const archive = zipSync({ 'Rich4-LAN': files }, { level: 5 });
writeFileSync(zip, archive);
writeFileSync(zip + '.sha256', createHash('sha256').update(archive).digest('hex') + '  ' + name + '\n');
console.log('打包完成', zip);

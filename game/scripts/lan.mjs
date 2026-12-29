// Source and portable builds use the same LAN relay and only mount the five game asset folders.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sirv from 'sirv';
import { startLan } from '../desktop/lan-relay.cjs';

const portable = process.argv[2] === '--portable';
const drop = process.argv[3];
const installs = drop ? [/\.exe$/i.test(drop) ? dirname(drop) : drop] : ['.', '..', '../Rich4', 'Rich4'];
const roots = portable ? installs.map(dir => join(dir, 'resources', 'dist', 'assets')) : ['public/assets'];
const folders = ['orig', 'maps', 'hd', 'ground', 'audio'];
const root = roots.find(dir => [...folders, 'orig/manifest.json', 'maps/maps.json'].every(file => existsSync(join(dir, file))));
if (!root) {
  console.error(portable
    ? '找不到游戏素材。请把已安装的 Rich4 重制版的 Rich4.exe 或其所在文件夹拖到「启动局域网.cmd」上。'
    : '请先按 README 配置 game/public/assets 下的本地游戏素材。');
  process.exit(1);
}
console.log(portable ? '正在启动局域网版…' : '正在构建局域网版…');
const assets = new Map(folders.map(name => [name, sirv(join(root, name))]));
// Starting another host must not overwrite the files of an ongoing game.
let client;
const { port, urls } = await startLan({ serve(req, res) {
  if (!client) { res.writeHead(503, { 'Retry-After': '5' }); res.end(); return; }
  const match = /^\/assets\/([^/]+)(\/.*)$/.exec(req.url);
  const serveAsset = match && assets.get(match[1]);
  if (!serveAsset) return client(req, res);
  req.url = match[2];
  serveAsset(req, res);
} });
const outDir = portable ? 'runtime/web' : `.cache/lan-${port}`;
if (!portable) {
  const { build } = await import('vite');
  await build({ mode: 'lan', logLevel: 'error', build: { outDir, copyPublicDir: false } });
}
client = sirv(outDir);
console.log(`本机打开 http://127.0.0.1:${port} ，进入派对模式建立房间。`);
for (const url of urls) console.log(`同一局域网的玩家打开 ${url} ，输入房间码加入。`);
console.log('保持此窗口开启，按 Ctrl+C 结束。');

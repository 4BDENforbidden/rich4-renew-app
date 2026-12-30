import { existsSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { startLan } from '../desktop/lan-relay.cjs';
import { folders, gameFiles } from './game-files.mjs';
import { runTunnel } from './tunnel.mjs';

const portable = process.argv[2] === '--portable';
const drop = portable && process.argv[3];
const online = process.argv[portable ? 4 : 2] === '--friends';
const installs = drop ? [/\.exe$/i.test(drop) ? dirname(drop) : drop] : ['.', '..', '../Rich4', 'Rich4'];
const roots = portable ? installs.map(dir => join(dir, 'resources', 'dist', 'assets')) : ['public/assets'];
const root = roots.find(dir => [...folders, 'orig/manifest.json', 'maps/maps.json'].every(file => existsSync(join(dir, file))));
if (!root) {
  console.error(portable
    ? '找不到游戏素材。请把已安装的 Rich4 重制版的 Rich4.exe 或其所在文件夹拖到启动脚本上。'
    : '请先按 README 配置 game/public/assets 下的本地游戏素材。');
  process.exit(1);
}
const base = realpathSync.native(root);
const assets = Object.fromEntries(folders.map(name => {
  const path = join(base, name);
  if (portable && realpathSync.native(path) !== path) throw new Error('安装目录中的素材文件夹不能是链接。');
  return [name, realpathSync.native(path)];
}));
async function website(mode, dir) {
  if (!portable) {
    const { build } = await import('vite');
    await build({ mode, logLevel: 'error', build: { outDir: dir, copyPublicDir: false } });
  }
  return realpathSync.native(dir);
}

if (online) {
  console.log('好友联机使用 Cloudflare 临时隧道。请只邀请信任的朋友，联机中请勿发送私人资料。');
  const web = await website('friends', portable ? 'runtime/friends' : '.cache/friends-web');
  runTunnel(portable ? 'runtime/cloudflared.exe' : '.cache/cloudflared.exe', web, assets);
} else {
  console.log('正在启动局域网版…');
  let client;
  const { port, urls } = await startLan({ serve(req, res) {
    if (!client) { res.writeHead(503, { 'Retry-After': '5' }); res.end(); return; }
    client(req, res);
  } });
  client = gameFiles(await website('lan', portable ? 'runtime/web' : `.cache/lan-${port}`), assets);
  console.log(`本机打开 http://127.0.0.1:${port} ，进入派对模式建立房间。`);
  for (const url of urls) console.log(`同一局域网的玩家打开 ${url} ，输入房间码加入。`);
  console.log('保持此窗口开启，按 Ctrl+C 结束。');
}

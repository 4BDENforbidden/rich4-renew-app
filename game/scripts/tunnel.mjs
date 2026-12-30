import { createHash } from 'node:crypto';
import { fork, spawn } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

export const version = '2026.12.2';
export const digest = '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264';
export function verifyCloudflared(bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== digest) throw new Error('cloudflared 校验失败，请重新下载完整压缩包。');
}

// The network-facing process may read its code and game data, but cannot write or spawn.
export function gameWorker(web, assets) {
  const scripts = import.meta.dirname;
  const paths = [scripts, join(scripts, '../desktop'), join(scripts, '../node_modules/ws'), web, ...Object.values(assets)];
  const worker = fork(join(scripts, 'friends.mjs'), ['--worker'], {
    execArgv: ['--permission', '--allow-net', ...paths.map(p => '--allow-fs-read=' + realpathSync.native(p))],
    windowsHide: true, env: { SystemRoot: process.env.SystemRoot },
  });
  worker.send({ web, assets });
  return worker;
}

export function runTunnel(binary, web, assets) {
  verifyCloudflared(readFileSync(binary));
  const worker = gameWorker(web, assets);
  let tunnel, url, ready = false;
  const timeout = setTimeout(() => fail('连接超时，请检查能否访问 Cloudflare Tunnel。'), 60_000);
  function fail(message) {
    console.error('好友联机已停止。' + message);
    process.exit(1);
  }
  process.on('exit', () => {
    worker.kill();
    tunnel?.kill();
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit());
  worker.once('exit', code => process.exit(code ?? 1));
  worker.once('message', ({ host, endpoint }) => {
    console.log('仅房主打开以下管理页，请勿转发或分享窗口截图。');
    console.log(host);
    console.log('保持启动窗口开启，按 Ctrl+C 可结束全部联机。正在连接 Cloudflare…');
    tunnel = spawn(binary, ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--metrics', '127.0.0.1:0', '--url', endpoint], {
      windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
      env: { SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP },
    });
    tunnel.once('error', err => fail(err.message));
    tunnel.once('exit', () => fail('Cloudflare 隧道已断开，请重新启动。'));
    createInterface({ input: tunnel.stderr }).on('line', line => {
      url ??= line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
      if (url && !ready && line.includes('Registered tunnel connection')) {
        clearTimeout(timeout);
        ready = true;
        worker.send(url);
        console.log('已在 Cloudflare 注册临时隧道。请在管理页生成邀请，让朋友确认网络可用。');
      }
    });
  });
}

import { test } from 'vitest';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
import { folders } from './game-files.mjs';
import { startFriends } from './friends.mjs';

function fixture(t) {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'Rich4 test ')));
  t.onTestFinished(() => rmSync(base, { recursive: true, force: true }));
  const web = join(base, 'web');
  mkdirSync(join(web, 'assets'), { recursive: true });
  writeFileSync(join(web, 'index.html'), 'game');
  writeFileSync(join(web, 'changelog.json'), '[{"title":"Test"}]');
  const assets = Object.fromEntries(folders.map(name => {
    const p = join(base, name);
    mkdirSync(p);
    return [name, p];
  }));
  writeFileSync(join(assets.maps, 'maps.json'), 'mapdata');
  writeFileSync(join(assets.maps, 'private.txt'), 'unrelated');
  writeFileSync(join(base, 'saves.json'), 'personal');
  const privateDir = join(base, 'private');
  mkdirSync(privateDir);
  writeFileSync(join(privateDir, 'notes.json'), 'personal');
  symlinkSync(privateDir, join(assets.maps, 'linked'), 'junction');
  linkSync(join(base, 'saves.json'), join(assets.maps, 'copy.json'));
  return { web, assets };
}

const origin = 'https://game-testing.trycloudflare.com';
function http(base, path, method, headers) {
  return new Promise((resolve, reject) => {
    const req = request(base, { path, method, headers }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', data => body += data);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}
async function socket(base, headers, id, token) {
  const ws = new WebSocket(base.replace('http:', 'ws:'), { headers });
  await once(ws, 'open');
  ws.send(JSON.stringify({ t: 'hello', id, token }));
  const [raw] = await once(ws, 'message');
  const hello = JSON.parse(raw);
  assert.equal(hello.t, 'ok');
  return { ws, token: hello.token };
}
test('friends require an independent invitation, approval and a matching WebSocket origin', async t => {
  const server = await startFriends({ ...fixture(t), shutdown: () => assert.fail('unexpected shutdown') });
  t.onTestFinished(() => server.stop());
  server.connect(origin);
  const host = new URL(server.host);
  const admin = (path, extra) => http(host.origin, path, 'POST', {
    origin: host.origin, authorization: 'Bearer ' + host.hash.slice(1), ...extra,
  });
  const guest = { host: new URL(origin).host, origin };
  const visit = (path, extra, method = 'GET') => http(server.endpoint, path, method, { ...guest, ...extra });
  assert.equal((await admin('/state', { authorization: '' })).status, 403);
  assert.equal((await admin('/new')).status, 409);
  const { gameURL } = JSON.parse((await admin('/state')).body);
  const owner = await socket(gameURL, { origin: gameURL }, 'rich4-party-club-room-1234');
  assert.equal((await visit('/')).status, 403);
  assert.equal((await visit('/invite')).status, 200);
  assert.equal((await visit('/claim', { authorization: 'Bearer wrong' }, 'POST')).status, 410);
  const { slots: [slot] } = JSON.parse((await admin('/new')).body);
  const claim = () => visit('/claim', { authorization: 'Bearer ' + new URL(slot.link).hash.slice(1) }, 'POST');
  const result = await claim();
  assert.equal(result.status, 200);
  assert.equal((await claim()).status, 410);
  const cookie = result.headers['set-cookie'][0];
  assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
  guest.cookie = cookie.split(';')[0];
  const approval = { 'x-slot': slot.id, 'x-pin': JSON.parse(result.body).pin };
  assert.equal((await visit('/assets/maps/maps.json')).status, 403);
  assert.equal((await visit('/changelog.json')).status, 403);
  assert.equal((await admin('/approve', { ...approval, 'x-pin': 'wrong' })).status, 409);
  const peer = 'rich4-party-club-u-xyz';
  await assert.rejects(socket(server.endpoint, guest, peer));
  assert.equal((await admin('/approve', approval)).status, 200);
  assert.equal(JSON.parse((await visit('/wait')).body).code, '1234');
  assert.equal((await visit('/')).body, 'game');
  assert.equal(JSON.parse((await visit('/changelog.json')).body)[0].title, 'Test');
  const map = await visit('/assets/maps/maps.json', { range: 'bytes=0-2' });
  assert.equal(map.status, 206);
  assert.equal(map.body, 'map');
  assert.match(map.headers['cache-control'], /no-store/);
  for (const path of ['/lan', '/state', '/host.html', '/runtime/node.exe', '/saves.json', '/assets/maps/linked/notes.json',
    '/assets/maps/copy.json', '/assets/maps/private.txt', '/assets/maps/../saves.json', '/assets/maps/%2e%2e%2fsaves.json']) {
    assert.equal((await visit(path)).status, 404, path);
  }
  assert.equal((await visit('/', {}, 'PUT')).status, 405);
  assert.equal((await visit('/stop', {}, 'POST')).status, 405);
  await assert.rejects(socket(server.endpoint, { ...guest, origin: 'https://example.org' }, peer));
  let user = await socket(server.endpoint, guest, peer);
  user.ws.close();
  await once(user.ws, 'close');
  const again = await socket(server.endpoint, guest, peer, user.token);
  assert.equal(again.token, user.token);
  const disconnected = once(again.ws, 'close');
  assert.equal((await admin('/revoke', approval)).status, 200);
  await disconnected;
  assert.equal((await visit('/')).status, 403);
  await assert.rejects(socket(server.endpoint, guest, peer));
  for (let i = 0; i < 3; i++) assert.equal((await admin('/new')).status, 200);
  assert.equal((await admin('/new')).status, 409);
  owner.ws.send(JSON.stringify({ t: 'bye' }));
  owner.ws.close();
  await once(owner.ws, 'close');
  assert.deepEqual(JSON.parse((await admin('/state')).body).slots, []);
});

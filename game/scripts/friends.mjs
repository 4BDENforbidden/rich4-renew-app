import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { relayCore } from '../desktop/lan-relay.cjs';
import { gameFiles } from './game-files.mjs';

const token = () => randomBytes(32).toString('base64url');
const loopback = '127.0.0.1';
const fail = (res, status = 403) => { res.writeHead(status); res.end(); };
const json = (res, obj) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
const page = (res, body) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(body); };
const guestPage = readFileSync(new URL('guest.html', import.meta.url));
const adminPage = readFileSync(new URL('host.html', import.meta.url));

function headers(res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' blob: data:; worker-src 'self' blob:; form-action 'none'");
}
async function listen(server) {
  server.listen(0, loopback);
  await once(server, 'listening');
  return `http://${loopback}:${server.address().port}`;
}

// Local administration, local player and Cloudflare each have an independent listener.
// Only the public listener's port is ever passed to cloudflared.
export async function startFriends({ web, assets, shutdown }) {
  const serve = gameFiles(web, assets);
  const adminKey = token();
  let origin = '', room = null;
  const slots = [];
  const relay = relayCore({
    maxSessions: 8,
    gate(m, ip, app, visitor) {
      if (visitor) {
        if (!/^rich4-party-club-u-[a-z0-9]+$/.test(m.id)) return { t: 'bad' };
        if ([...relay.sessions.values()].some(s => s.visitor === visitor && s.id !== m.id && s.ws)) return { t: 'full' };
      } else if (!/^rich4-party-club-room-\d{4,6}$/.test(m.id) || relay.rooms().length) return { t: 'taken' };
      return null;
    },
  });
  function revoke(slot) {
    slots.splice(slots.indexOf(slot), 1);
    for (const s of relay.sessions.values()) if (s.visitor === slot) relay.kick(s, '房主已撤銷邀請');
    for (const socket of slot.sockets) socket.destroy();
  }
  function refresh() {
    const code = relay.rooms()[0];
    const current = code ? relay.sessions.get('rich4-party-club-room-' + code) : null;
    for (const slot of [...slots]) {
      if (room !== current || Date.now() >= slot.expires) revoke(slot);
    }
    room = current;
    return code;
  }
  const timer = setInterval(refresh, 1000);
  const local = createServer((req, res) => {
    headers(res);
    if ('http://' + req.headers.host !== gameURL) return fail(res);
    serve(req, res);
  });
  const gameURL = await listen(local);
  local.on('upgrade', (req, socket, head) => {
    if ('http://' + req.headers.host !== gameURL || req.headers.origin !== gameURL || req.url !== '/') return socket.destroy();
    relay.server.emit('upgrade', req, socket, head);
  });
  const control = createServer((req, res) => {
    headers(res);
    if ('http://' + req.headers.host !== hostURL) return fail(res);
    if (req.method === 'GET' && req.url === '/') return page(res, adminPage);
    if (req.method !== 'POST' || req.headers.origin !== hostURL || req.headers.authorization !== 'Bearer ' + adminKey) return fail(res);
    const code = refresh();
    if (req.url === '/stop') {
      res.on('finish', shutdown);
      return json(res, { stopped: true });
    }
    if (req.url === '/new' && code && origin && slots.length < 3) {
      slots.push({ id: token(), invite: token(), sockets: new Set(), expires: Date.now() + 10 * 60_000 });
    } else if (req.url === '/approve' || req.url === '/revoke') {
      const slot = slots.find(s => s.id === req.headers['x-slot']);
      if (!slot) return fail(res, 409);
      if (req.url === '/revoke') revoke(slot);
      else {
        if (!slot.pin || slot.pin !== req.headers['x-pin']) return fail(res, 409);
        slot.approved = true;
        slot.expires = Infinity;
      }
    } else if (req.url !== '/state') return fail(res, 409);
    json(res, { gameURL, code, ready: !!origin, slots: slots.map(s => ({
      id: s.id, link: s.invite && origin + '/invite#' + s.invite, pin: s.pin, approved: s.approved,
    })) });
  });
  const hostURL = await listen(control);

  function visitor(req) {
    const id = /(?:^|; *)__Host-rich4=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
    return id && slots.find(s => s.session === id);
  }
  // Animated maps load thousands of small frames. Limit anonymous attempts separately.
  const anonymous = { since: 0, hits: 0 };
  function allowed(req) {
    if (!origin || 'https://' + req.headers.host !== origin) return false;
    const client = visitor(req) || anonymous;
    if (!client.since || Date.now() - client.since > 1000) { client.hits = 0; client.since = Date.now(); }
    return ++client.hits <= (client.approved ? 4096 : 60);
  }
  const entrance = createServer((req, res) => {
    headers(res);
    if (!allowed(req)) return fail(res, 429);
    if (req.method === 'GET' && req.url === '/invite') return page(res, guestPage);
    const code = refresh();
    if (!code) return fail(res, 410);
    if (req.method === 'POST' && req.url === '/claim') {
      if (req.headers.origin !== origin) return fail(res);
      const slot = slots.find(s => s.invite && req.headers.authorization === 'Bearer ' + s.invite);
      if (!slot) return fail(res, 410);
      delete slot.invite;
      slot.session = token();
      slot.pin = String(randomInt(100000, 1000000));
      slot.expires = Date.now() + 5 * 60_000;
      res.setHeader('Set-Cookie', `__Host-rich4=${slot.session}; Path=/; Secure; HttpOnly; SameSite=Strict`);
      return json(res, { pin: slot.pin });
    }
    const slot = visitor(req);
    if (!slot) return fail(res);
    if (req.url === '/wait' && req.method === 'GET') return json(res, slot.approved ? { code } : { pin: slot.pin });
    if (!slot.approved) return fail(res);
    serve(req, res);
  });
  entrance.on('upgrade', (req, socket, head) => {
    if (!allowed(req) || req.url !== '/' || req.headers.origin !== origin || !refresh()) return socket.destroy();
    const slot = visitor(req);
    if (!slot?.approved || slot.sockets.size >= 2) return socket.destroy();
    slot.sockets.add(socket);
    socket.once('close', () => slot.sockets.delete(socket));
    req.visitor = slot;
    relay.server.emit('upgrade', req, socket, head);
  });
  const endpoint = await listen(entrance);
  return {
    host: hostURL + '/#' + adminKey, endpoint,
    connect(url) {
      if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url)) throw new Error('无效的 Cloudflare 地址');
      origin = url;
    },
    stop() {
      clearInterval(timer);
      for (const slot of [...slots]) revoke(slot);
      relay.stop();
      for (const s of [entrance, local, control]) { s.close(); s.closeAllConnections(); }
    },
  };
}

if (process.send && process.argv[2] === '--worker') {
  process.once('disconnect', () => process.exit());
  process.once('message', async config => {
    const host = await startFriends({ ...config, shutdown: () => process.exit() });
    process.send({ host: host.host, endpoint: host.endpoint });
    process.once('message', url => host.connect(url));
  });
}

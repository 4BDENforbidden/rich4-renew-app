import { createReadStream, lstatSync, readdirSync, realpathSync } from 'node:fs';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream';

export const folders = ['orig', 'maps', 'hd', 'ground', 'audio'];
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.json': 'application/json',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.m4a': 'audio/mp4',
};

// Only files indexed at startup are reachable. No request value becomes a filesystem path.
export function gameFiles(web, assets) {
  const files = new Map();
  function index(dir, prefix, media) {
    if (lstatSync(dir).isSymbolicLink()) throw new Error('素材目录不能是链接 ' + dir);
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      if (item.name.startsWith('.')) continue;
      const file = join(dir, item.name), key = prefix + '/' + item.name;
      if (item.isDirectory()) index(file, key, media);
      if (!item.isFile()) continue;
      const ext = extname(item.name).toLowerCase();
      if (media ? !['.webp', '.png', '.jpg', '.m4a', '.json'].includes(ext) : !types[ext]) continue;
      files.set(key, file);
    }
  }
  files.set('/', join(web, 'index.html'));
  files.set('/index.html', files.get('/'));
  files.set('/changelog.json', join(web, 'changelog.json'));
  index(join(web, 'assets'), '/assets', false);
  for (const name of folders) index(assets[name], '/assets/' + name, true);

  return (req, res) => {
    const fail = code => { res.writeHead(code); res.end(); };
    if (!['GET', 'HEAD'].includes(req.method)) return fail(405);
    let key;
    try { key = decodeURIComponent(req.url.split('?')[0]); } catch { return fail(400); }
    const file = files.get(key);
    if (!file) return fail(404);
    let stat;
    try {
      stat = lstatSync(file);
      if (!stat.isFile() || stat.nlink !== 1 || realpathSync.native(file) !== file) return fail(404);
    } catch (err) {
      if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'ERR_ACCESS_DENIED'].includes(err.code)) return fail(404);
      throw err;
    }
    const size = stat.size;
    let start = 0, end = size - 1;
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
    if (range) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
      if (start > end) { res.setHeader('Content-Range', 'bytes */' + size); return fail(416); }
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    }
    res.writeHead(range ? 206 : 200, {
      'Accept-Ranges': 'bytes', 'Content-Type': types[extname(file).toLowerCase()],
      'Content-Length': end - start + 1, 'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD' || !size) return res.end();
    pipeline(createReadStream(file, { start, end }), res, err => { if (err) res.destroy(); });
  };
}

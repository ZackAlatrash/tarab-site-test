/**
 * A tiny static file server for the e2e checks: serves a built `dist` (or any folder) the way a static
 * host does: `/x/` → `/x/index.html`, gzip for text when the browser asks for it (like Cloudflare
 * Pages), Cloudflare Pages' default caching (max-age=0, must-revalidate, ETag → 304), byte ranges for
 * video, 404.html for missing paths. Port 0 = a free port.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.xml', '.txt', '.webmanifest']);

export type Served = { url: string; close: () => Promise<void> };

export async function serveStatic(dir: string, opts: { gzip?: boolean } = {}): Promise<Served> {
  const root = resolve(dir);
  const gz = new Map<string, Buffer>();
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    let rel: string;
    try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
    let file = normalize(join(root, rel));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    let status = 200;
    if (!existsSync(file)) {
      const nf = join(root, '404.html');
      if (!existsSync(nf)) { res.writeHead(404).end('not found'); return; }
      file = nf; status = 404;
    }
    const ext = extname(file).toLowerCase();
    const type = TYPES[ext] || 'application/octet-stream';
    const st = statSync(file);
    const size = st.size;
    const etag = `"${size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
    const headers: Record<string, string | number> = { 'content-type': type, 'cache-control': 'public, max-age=0, must-revalidate', etag, 'accept-ranges': 'bytes' };
    if (status === 200 && req.headers['if-none-match'] === etag) { res.writeHead(304, { etag, 'cache-control': String(headers['cache-control']) }).end(); return; }

    if (opts.gzip && COMPRESSIBLE.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
      let body = gz.get(file);
      if (!body) { body = gzipSync(readFileSync(file), { level: 9 }); gz.set(file, body); }
      res.writeHead(status, { ...headers, 'content-encoding': 'gzip', 'content-length': body.length, vary: 'accept-encoding' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
    if (range && status === 200 && (range[1] || range[2])) {
      const start = range[1] ? +range[1] : Math.max(0, size - +range[2]);
      const end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
      if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
      res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
      if (req.method === 'HEAD') { res.end(); return; }
      createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(status, { ...headers, 'content-length': size });
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(file).pipe(res);
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const port = (server.address() as { port: number }).port;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((ok) => { server.closeAllConnections?.(); server.close(() => ok()); }),
  };
}

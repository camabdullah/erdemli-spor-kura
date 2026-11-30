import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json; charset=utf-8' };
const publicFiles = new Set(['index.html', 'styles.css', 'core.js', 'app.js', 'audio.js', 'favicon.svg', 'assets/erdemliler-logo.png']);
export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname) === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const absolute = resolve(root, path);
    if (!absolute.startsWith(root.endsWith(sep) ? root : root + sep) || !publicFiles.has(path)) {
      res.writeHead(404); return res.end('Bulunamadı');
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end(); }
    const data = await readFile(absolute);
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404); res.end('Bulunamadı'); }
});
server.listen(port, '127.0.0.1', () => console.log(`Erdemli Spor hazır: http://localhost:${port}\nDurdurmak için Ctrl+C.`));
server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `${port} portu kullanımda. PORT değişkeniyle başka port seçin.` : error.message); process.exitCode = 1; });

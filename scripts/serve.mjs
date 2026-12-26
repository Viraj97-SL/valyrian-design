// Serves the repository on this computer only, because browsers block 3D modules in files opened directly.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

export const server = createServer((req, res) => {
  const stop = (code) => { res.writeHead(code).end(String(code)); };
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const path = normalize(join(root, name));
    if (!path.startsWith(root) || name.includes('\0') || path.slice(root.length).split(sep).some((s) => s.startsWith('.'))) return stop(404);
    if (statSync(path).isDirectory()) {
      if (!name.endsWith('/')) return res.writeHead(302, { location: `${encodeURI(name)}/` }).end();
      return send(join(path, 'index.html'));
    }
    return send(path);
  } catch { return stop(404); }
  function send(file) {
    statSync(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4173;
  server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is busy. Try: PORT=${port + 1} npm start` : e.message); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port}`));
}

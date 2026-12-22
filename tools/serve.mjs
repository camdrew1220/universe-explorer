// Local server that mimics GitHub Pages: the app is at /universe-explorer/.
// Usage: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '/universe-explorer/';
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.md': 'text/markdown', '.woff2': 'font/woff2',
};

export function serve(port = 8080) {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (!path.startsWith(BASE)) {
      response.writeHead(302, { location: BASE }).end();
      return;
    }
    const file = normalize(join(ROOT, path.slice(BASE.length) || 'index.html'));
    try {
      if (!file.startsWith(ROOT) || file.includes(`${sep}.git${sep}`)) throw new Error('outside');
      const data = await readFile(file);
      response.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store',
      }).end(data);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve({
      url: `http://127.0.0.1:${server.address().port}${BASE}`, close: () => server.close(),
    }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve(Number(process.argv[2]) || 8080);
  console.log(`Universe Explorer: ${url}`);
}

import { readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createServer } from 'node:http';

const host = '127.0.0.1';
const port = 8137;
const address = `${host}:${port}`;
const file = new URL('../dist/Vesperfall.html', import.meta.url);
const page = await readFile(file, { flag: constants.O_RDONLY | constants.O_NOFOLLOW }).catch(() => null);
if (!page?.length) {
  console.error('Missing dist/Vesperfall.html. Run npm run build first.');
  process.exit(1);
}

const server = createServer((request, response) => {
  const path = request.url.split('?', 1)[0];
  if (request.headersDistinct.host?.length !== 1 || request.headers.host !== address ||
      !['GET', 'HEAD'].includes(request.method) || !['/', '/Vesperfall.html'].includes(path)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': page.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(request.method === 'GET' ? page : undefined);
});

server.on('error', error => {
  console.error(`Cannot start Vesperfall at http://${address}/ (${error.message}).`);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log(`Vesperfall is running at http://${address}/  Press Control+C to stop.`);
});

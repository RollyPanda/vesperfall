// Run separately with node tests/mac-check.mjs while the game server is stopped.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const address = '127.0.0.1:8137';
const html = '<!doctype html><title>Vesperfall ☾</title>';

function fetchPage(path, method = 'GET', host = address) {
  return new Promise((resolve, reject) => {
    const req = request({
      host: '127.0.0.1', port: 8137, path, method, headers: { Host: host }, agent: false,
    }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
      response.on('error', reject);
    });
    req.setTimeout(3000, () => req.destroy(new Error('Game page timed out')));
    req.on('error', reject);
    req.end();
  });
}

async function exercise(command, args, env) {
  const server = spawn(command, args, { env, cwd: tmpdir(), stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = once(server, 'exit');
  let stderr = '';
  server.stderr.on('data', data => { stderr += data; });
  let idle;
  try {
    const ready = await Promise.race([
      once(server.stdout, 'data').then(([data]) => data.toString()),
      exited.then(() => { throw new Error(stderr || 'Launcher exited before it was ready'); }),
    ]);
    assert.ok(ready.includes('http://' + address + '/'), ready);
    idle = connect(8137, '127.0.0.1');
    await once(idle, 'connect');
    const response = await fetchPage('/');
    assert.equal(response.status, 200);
    assert.equal(response.body, html);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.match(response.headers['content-type'], /^text\/html/);
    assert.equal((await fetchPage('/Vesperfall.html?v=1')).body, html);
    const head = await fetchPage('/', 'HEAD');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    assert.equal(Number(head.headers['content-length']), Buffer.byteLength(html));
    for (const path of ['/Start.command', '/../MAC-HELP.txt', '/art/notice.txt', '/dist/Vesperfall.html']) {
      assert.equal((await fetchPage(path)).status, 404, path);
    }
    assert.equal((await fetchPage('/', 'GET', 'example.invalid')).status, 404);
    assert.ok((await fetchPage('/', 'POST')).status >= 400);
  } finally {
    idle?.destroy();
    server.kill('SIGTERM');
    await exited;
  }
}

test('Mac bundle and single-page servers', { skip: process.platform === 'win32' }, async t => {
  const temp = await mkdtemp(join(tmpdir(), 'Moon & Ash '));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const repo = join(temp, 'source');
  const extracted = join(temp, 'Vesperfall');
  for (const dir of ['dist', 'tools', 'art']) await mkdir(join(repo, dir), { recursive: true });
  for (const name of ['Start.command', 'MAC-HELP.txt', 'tools/package.py', 'tools/play.mjs']) {
    await cp(join(project, name), join(repo, name));
  }
  await writeFile(join(repo, 'art/notice.txt'), 'License');
  await writeFile(join(repo, 'dist/Vesperfall.html'), html);
  execFileSync('python3', ['-I', join(repo, 'tools/package.py')], { cwd: temp });
  assert.equal(await readFile(join(temp, 'Vesperfall.html'), 'utf8'), html);
  execFileSync('python3', ['-I', '-c', `
from pathlib import Path
from zipfile import ZipFile
with ZipFile("Vesperfall-Mac.zip") as z:
    assert z.testzip() is None
    assert sorted(z.namelist()) == ["Vesperfall/" + n for n in
        ("MAC-HELP.txt", "Start.command", "Vesperfall.html", "licenses/notice.txt")]
    assert z.read("Vesperfall/Vesperfall.html") == Path("Vesperfall.html").read_bytes()
    assert z.read("Vesperfall/licenses/notice.txt") == b"License"
    z.extractall()
    name = "Vesperfall/Start.command"
    mode = (z.getinfo(name).external_attr >> 16) & 0o777
    assert mode == 0o755
    Path(name).chmod(mode)
`], { cwd: temp });

  // Select both launcher branches without invoking a browser or requiring macOS.
  const uname = join(temp, 'uname');
  const env = { ...process.env, PATH: temp + ':' + process.env.PATH };
  await writeFile(uname, '#!/bin/sh\necho Darwin\n', { mode: 0o755 });
  await t.test('extracted launcher with system Perl', () =>
    exercise(join(extracted, 'Start.command'), ['--no-open'], env));
  await writeFile(uname, '#!/bin/sh\necho Linux\n');
  await t.test('source launcher with Python', () =>
    exercise(join(repo, 'Start.command'), ['--no-open'], env));
  await t.test('npm play entry point', () =>
    exercise(process.execPath, [join(repo, 'tools/play.mjs')], env));
});

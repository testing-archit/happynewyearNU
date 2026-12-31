// Her film: hers alone, nothing before midnight, and in pieces, which is how an iPhone asks for it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { MEMBER, OTHER, OWNER, start } from './app.ts';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), F = '/api/2027/film', get = (base: string, cookie: string, range?: string) => fetch(base + F, { headers: { cookie, ...(range ? { range } : {}) } });
let early: Awaited<ReturnType<typeof start>>, late: typeof early, file: Buffer;
before(async () => {
  fs.copyFileSync(path.join(import.meta.dirname, 'clip.mp4'), path.join(dir, 'film.mp4')); file = fs.readFileSync(path.join(dir, 'film.mp4')); fs.writeFileSync(path.join(dir, 'midnight.json'), JSON.stringify({ title: 'Hello', text: 'A note.', promises: [] }));
  [early, late] = await Promise.all([start({ PRIVATE_DIR: dir, MIDNIGHT: new Date(Date.now() + 9e6).toISOString() }), start({ PRIVATE_DIR: dir, MIDNIGHT: '2026-01-01T00:00:00Z' })]);
});
after(async () => { await Promise.all([early?.stop(), late?.stop()]); fs.rmSync(dir, { recursive: true }); });
test('nobody gets it early, and only she gets it after', async () => {
  assert.equal((await get(early.base, OWNER)).status, 404); const m = (await early.call('GET', '/api/2027/midnight')).json; assert.ok(m.there && !('note' in m) && !('film' in m));
  for (const [c, want] of [['', 401], [OTHER, 404], [MEMBER, 404]] as const) assert.equal((await get(late.base, c)).status, want);
  const all = await get(late.base, OWNER); assert.equal(all.status, 200); assert.ok(Buffer.from(await all.arrayBuffer()).equals(file)); assert.equal((await late.call('GET', '/api/2027/midnight')).json.film, true);
});
test('it comes in pieces', async () => {
  const n = file.length; for (const [range, a, z] of [['bytes=0-1', 0, 1], ['bytes=100-', 100, n - 1], ['bytes=-50', n - 50, n - 1], [`bytes=10-${n + 99}`, 10, n - 1]] as const) { const r = await get(late.base, OWNER, range); assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), `bytes ${a}-${z}/${n}`); assert.ok(Buffer.from(await r.arrayBuffer()).equals(file.subarray(a, z + 1)), range); }
  assert.equal((await get(late.base, OWNER, `bytes=${n}-`)).status, 416);
});
test('it plays in her midnight note, and stops when the note closes', async () => {
  const b = await chromium.launch({ channel: 'chrome' }); try {
    const c = await b.newContext({ viewport: { width: 390, height: 664 } }); await c.addCookies([{ name: 'avni', value: 'owner', url: late.base }]); const p = await c.newPage(), bad: string[] = []; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
    await p.goto(late.base + '/api/2027'); await p.waitForSelector('html[data-ready]'); await p.waitForFunction(() => (document.getElementById('note') as HTMLDialogElement).open, undefined, { timeout: 8000 }); /* by itself, the first time */ await p.waitForFunction(() => (document.getElementById('film') as HTMLVideoElement).readyState >= 1);
    assert.ok(await p.evaluate(async () => { const v = document.getElementById('film') as HTMLVideoElement; v.muted = true; await v.play(); await new Promise((r) => setTimeout(r, 500)); return v.currentTime > 0.1; }), 'plays');
    fs.mkdirSync('shots', { recursive: true }); await p.screenshot({ path: 'shots/film.png' });
    await p.click('#full'); await p.waitForFunction(() => document.fullscreenElement?.id === 'film'); await p.evaluate(() => document.exitFullscreen()); await p.waitForFunction(() => !document.fullscreenElement);
    /* an iPhone only has the video's own way in */ await p.evaluate(() => { const v = document.getElementById('film') as any; v.requestFullscreen = undefined; v.webkitEnterFullscreen = () => { v.dataset.asked = '1'; }; }); await p.click('#full'); assert.equal(await p.locator('#film').getAttribute('data-asked'), '1');
    await p.locator('#fly').scrollIntoViewIfNeeded(); await p.click('#fly'); await p.waitForFunction(() => { const v = document.getElementById('film') as HTMLVideoElement; return v.paused && v.hidden; });
    await p.waitForTimeout(900); await p.reload(); await p.waitForSelector('#mid.open'); await p.waitForTimeout(2600); assert.equal(await p.evaluate(() => (document.getElementById('note') as HTMLDialogElement).open), false, 'only the first time');
    await p.click('#mid'); await p.waitForFunction(() => !(document.getElementById('film') as HTMLVideoElement).hidden); assert.deepEqual(bad, []);
  } finally { await b.close(); }
});

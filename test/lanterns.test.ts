// @ts-nocheck: small browser scripts, one for each game.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { OWNER, start } from './app.ts';

let t, b; before(async () => { t = await start(); b = await chromium.launch({ channel: 'chrome' }); fs.mkdirSync('shots', { recursive: true }); }); after(async () => { await b?.close(); t.stop(); });
const T = {
  guess: async (p, S) => { await p.click('#g'); for (let i = 0; i < 10; i++) { await p.waitForFunction((n) => document.getElementById('st').textContent === `Note ${n} / 10`, i + 1); await p.click('[data-n="3"]'); } await p.waitForFunction(() => /\/ 10\. /.test(document.getElementById('st').textContent)); return true; },
  raag: async (p) => { await p.click('[data-n="0"]'); return await p.locator('.list .on').count() === 1 && await p.locator('.list button').count() === 12; },
  anta: async (p, S) => { await p.click('#g'); await p.click('#g'); return /^1 song/.test(await S()) && /^[A-Z]$/.test(await p.innerText('#ak')); },
  emoji: async (p) => { for (let i = 0; i < 12; i++) { await p.waitForFunction((n) => document.getElementById('st')?.textContent === `${n} / 12`, i + 1); await p.locator('.list button').first().click(); } await p.waitForFunction(() => /\/12$/.test(document.querySelector('.huge').textContent)); return true; },
  grid: async (p) => { await p.click('[data-k="2-3"]'); await p.click('#g'); await p.waitForSelector('.dhun .now'); await p.click('#g'); return await p.locator('.dhun .on').count() === 1 && !(await p.locator('.now').count()); },
  tabla: async (p) => { await p.click('[data-n="0"]'); return true; },
  open: async (p, S) => { for (const x of await p.locator('.house button').all()) await x.click(); return /^All twelve/.test(await S()); },
  jump: async (p, S) => { await p.locator('#g').dispatchEvent('pointerdown'); await p.waitForTimeout(950); await p.locator('#g').dispatchEvent('pointerup'); await p.waitForFunction(() => /Straight/.test(document.getElementById('st').textContent)); return true; },
  bells: async (p, S) => { for (let i = 0; i < 3; i++) await p.click('#g'); return await S() === '3 / 108'; },
  pop: async (p, S) => { for (const x of await p.locator('.wrap button').all()) await x.click(); return /Sukoon/.test(await S()); },
  grapes: async (p, S) => { for (const x of await p.locator('.grapes button').all()) await x.click(); return /All twelve/.test(await S()); },
  bag: async (p, S) => { await p.fill('#to', '<b>Goa</b>'); await p.locator('.chips button').first().click(); await p.click('#g'); return await S() === '1 thing packed. <b>Goa</b>, here you come!'; },
  burn: async (p, S) => { await p.fill('#tx', 'made up worry'); await p.click('#g'); await p.waitForFunction(() => /ash/.test(document.getElementById('st').textContent)); return !(await p.evaluate(() => JSON.stringify(localStorage))).includes('worry'); },
  plates: async (p, S) => { for (const x of await p.locator('.plates button').all()) await x.click(); await p.waitForFunction(() => !document.querySelector('.plates .on')); return /^9 /.test(await S()); },
  wheel: async (p, S) => { await p.click('#g'); await p.waitForFunction(() => document.getElementById('st').textContent); const top = await p.evaluate(() => { const r = document.querySelector('.wheel').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + 30); return [...document.querySelectorAll('#wh path')].indexOf(e); }); const W = ['Chai and a song','Stars from the terrace','An old film','Learn a new song','A full rest day','Street food','A long walk','Call a friend']; return W[top] === await S(); },
  word: async (p) => { await p.locator('.chips button').first().click(); await p.waitForFunction(() => document.getElementById('wp').naturalWidth === 1080); return true; },
  rangoli: async (p) => { const q = await p.locator('#rg').boundingBox(); await p.mouse.move(q.x + q.width / 2 + 20, q.y + q.height / 2 + 10); await p.mouse.down(); await p.mouse.move(q.x + q.width / 2 + 90, q.y + q.height / 2 + 40, { steps: 8 }); await p.mouse.up(); return await p.evaluate(() => { const d = document.getElementById('rg').getContext('2d').getImageData(0, 0, 600, 600).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200) n++; return n > 3000; }); },
  diya: async (p, S) => { await p.fill('#to', 'a "good" <i>thing</i>'); await p.click('#g'); await p.click('.river button'); return await S() === 'a "good" <i>thing</i>'; },
  world: async (p) => await p.locator('.cities li').count() === 12 && /Tokyo\s*\d\d:\d\d/.test(await p.innerText('.cities')),
  wordle: async (p, S) => { for (let i = 0; i < 6; i++) { await p.fill('#to', 'abcde'); await p.click('#f button'); } return /^It was /.test(await S()) && await p.locator('.wd i').count() === 30; },
  cross: async (p, S) => { for (const x of await p.locator('.cw input').all()) await x.fill(await x.getAttribute('data-c')); await p.click('#g'); return await S() === 'All correct!'; },
  pairs: async (p, S) => { const at = {}; const n = 16; const see = async (i) => { await p.click(`[data-n="${i}"]`); return p.getAttribute(`[data-n="${i}"]`, 'aria-label'); }; for (let i = 0; i < n; i += 2) { const a = await see(i), c = await see(i + 1); (at[a] ??= []).push(i); (at[c] ??= []).push(i + 1); await p.waitForTimeout(780); } for (const [i, j] of Object.values(at)) if (!(await p.locator(`[data-n="${i}"].on`).count())) { await see(i); await see(j); } return /Done in/.test(await S()); },
  chai: async (p, S) => { await p.click('#g'); await p.waitForFunction(() => /Your best/.test(document.getElementById('st').textContent), null, { timeout: 25000 }); return true; },
  kite: async (p, S) => { await p.click('#g'); await p.waitForFunction(() => /metre/.test(document.getElementById('st').textContent)); await p.waitForFunction(() => /Your best/.test(document.getElementById('st').textContent), null, { timeout: 40000 }); return true; },
  run: async (p, S) => { await p.click('#g'); await p.waitForFunction(() => /Your best/.test(document.getElementById('st').textContent), null, { timeout: 25000 }); return true; },
  stars: async (p, S) => { for (const x of await p.locator('.stars button').all()) await x.click(); return /^A mic!/.test(await S()) && await p.locator('.stars polyline').count() === 3; },
  bingo: async (p, S) => { for (const i of [0, 1, 2, 3]) await p.click(`[data-n="${i}"]`); return await S() === '1 line bingo!'; },
  jar: async (p, S) => { await p.fill('#to', 'made up'); await p.click('#g'); return /^1 note /.test(await S()); },
  pred: async (p) => { await p.fill('[data-n="0"]', 'made up'); await p.click('#gb'); await p.click('[data-g=pred]'); return await p.inputValue('[data-n="0"]') === 'made up'; },
  garden: async (p, S) => { await p.click('#g'); return /1 in all/.test(await S()) && await p.isDisabled('#g'); },
  book: async (p) => { for (let i = 0; i < 3; i++) await p.locator('.list button').first().click(); return /Full Speed, Songs and Sukoon/.test(await p.innerText('.slip')); },
};
const visit = async (viewport, errors) => { const ctx = await b.newContext({ viewport }), [name, value] = OWNER.split('='); await ctx.addCookies([{ name, value, url: t.base }]); const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text())); await p.goto(`${t.base}/api/2027`); await p.waitForSelector('html[data-ready]'); return p; };
test('each game and ritual works on a small phone', async () => {
  const errors = [], bad = [], todo = Object.entries(T);
  const one = async () => { const p = await visit({ width: 360, height: 700 }, errors); await p.click('#play'); await p.click('#more'); for (let g = todo.shift(); g; g = todo.shift()) { try { await p.click(`[data-g=${g[0]}]`); if (!(await g[1](p, () => p.innerText('#st')))) bad.push(g[0]); if (await p.evaluate(() => { const d = document.getElementById('games'); return d.scrollWidth > d.clientWidth; })) bad.push(`${g[0]} is too wide`); await p.screenshot({ path: `shots/${g[0]}.png` }); } catch (e) { bad.push(`${g[0]}: ${e.message.slice(0, 200)}`); } if (await p.isVisible('#gb')) await p.click('#gb'); } };
  await Promise.all(Array.from({ length: 6 }, one)); assert.deepEqual(bad, []); assert.deepEqual(errors, []);
});
test('all twelve lanterns fly, stay up, and nothing covers them', async () => {
  const errors = []; for (const size of [{ width: 360, height: 640 }, { width: 1200, height: 780 }]) { const p = await visit(size, errors);
    assert.ok(await p.evaluate(() => { const q = (e) => e.getBoundingClientRect(); const hit = (a, z) => !(z.right <= a.left || z.left >= a.right || z.bottom <= a.top || z.top >= a.bottom), all = [q(document.querySelector('h1')), ...[...document.querySelectorAll('.l')].map(q)]; return ['back', 'mid', 'play'].filter((i) => !document.getElementById(i).hidden).every((i) => !all.some((z) => hit(q(document.getElementById(i)), z))); }));
    for (let i = 0; i < 12; i++) { await p.locator(`.l[data-i="${i}"]`).evaluate((e) => e.click()); /* one flying past could take a click meant for this one */ await p.click('#fly'); await p.waitForFunction((n) => document.querySelectorAll('.l.up').length === n, i + 1); await p.waitForFunction(() => !document.getElementById('note').open); }
    await p.waitForSelector('#end:not([hidden])', { timeout: 15000 }); await p.reload(); await p.waitForSelector('html[data-ready]'); await p.waitForFunction(() => document.querySelectorAll('.l.up').length === 12); await p.screenshot({ path: `shots/lanterns-${size.width}.png` });
    await p.click('#play'); await p.click('.duo'); await p.waitForSelector('#one'); assert.equal(await p.getAttribute('nav a', 'href'), '/'); await p.goto(`${t.base}/api/2027`); await p.waitForSelector('html[data-ready]'); await p.click('#again'); await p.waitForFunction(() => !document.querySelectorAll('.l.up').length); await p.waitForTimeout(900); await p.close(); }
  assert.deepEqual(errors, []);
});
test('Back goes one step up, sound stays off, and everything can be reached on a sideways phone', async () => {
  const errors = [], p = await visit({ width: 390, height: 780 }, errors), back = p.goBack.bind(p); p.goBack = async () => { await p.waitForTimeout(80); await back(); }; // nobody presses Back within a few milliseconds of a tap
  await p.click('#play'); await p.click('#gs'); assert.equal(await p.innerText('#gs'), 'Sound off'); await p.click('[data-g=simon]'); await p.click('#sg'); assert.equal(await p.locator('#any').count(), 0);
  await p.goBack(); await p.waitForSelector('#any'); await p.click('#any'); await p.waitForFunction(() => !document.getElementById('any')); await p.goBack(); await p.waitForSelector('#any'); assert.ok((await p.locator('.played').count()) >= 1);
  await p.goBack(); await p.waitForFunction(() => !document.getElementById('games').open); await p.locator('.l').first().click({ force: true }); await p.goBack(); await p.waitForFunction(() => !document.getElementById('note').open); assert.match(p.url(), /\/api\/2027$/); await p.reload(); await p.waitForSelector('html[data-ready]'); await p.click('#play'); assert.equal(await p.innerText('#gs'), 'Sound off'); await p.click('#gx');
  await p.setViewportSize({ width: 780, height: 360 }); await p.waitForTimeout(3600); assert.ok(await p.evaluate(() => [...document.querySelectorAll('.l')].every((l) => l.getBoundingClientRect().bottom + scrollY <= document.documentElement.scrollHeight + 1) && getComputedStyle(document.documentElement).overflowY === 'auto')); assert.deepEqual(errors, []);
});
test('what she makes on one phone is on the other', async () => {
  const errors = [], a = await visit({ width: 390, height: 780 }, errors); await a.click('#play'); await a.click('#more'); await a.click('[data-g=pred]'); await a.fill('[data-n="1"]', 'made up guess'); await a.click('#gb'); await a.click('[data-g=scratch]'); await a.click('#op'); await a.click('#us'); assert.equal(await a.innerText('#us'), 'Used'); await a.waitForTimeout(1200);
  const c = await visit({ width: 390, height: 780 }, errors); await c.waitForTimeout(500); await c.click('#play'); await c.click('[data-g=scratch]'); await c.click('#op'); assert.equal(await c.innerText('#us'), 'Used'); await c.click('#gb'); await c.click('#more'); await c.click('[data-g=pred]'); assert.equal(await c.inputValue('[data-n="1"]'), 'made up guess'); assert.deepEqual(errors, []);
});

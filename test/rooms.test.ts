import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { MEMBER, OTHER, OWNER, start } from './app.ts';

let t: Awaited<ReturnType<typeof start>>; before(async () => { t = await start(); }); after(() => t.stop());
const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24), P = '/api/2027', R = `${P}/rooms`;
test('who may see what', async () => {
  const hers = await t.call('GET', P); assert.equal(hers.status, 200); assert.match(hers.text, /for You/); assert.doesNotMatch(hers.text, /__(NAME|MONTHS)__|(?:src|href)="https?:/); assert.match(hers.headers.get('content-security-policy')!, /default-src 'none'/); assert.match(hers.headers.get('cache-control')!, /no-store/);
  const other = await t.call('GET', P, undefined, OTHER); assert.equal(other.status, 307); assert.equal(other.headers.get('location'), `${P}/together`); assert.equal((await t.call('GET', `${P}/together`, undefined, OTHER)).status, 200);
  for (const u of [P, `${P}/together`]) { const out = await t.call('GET', u, undefined, ''); assert.equal(out.status, 307); assert.equal(out.headers.get('location'), '/'); assert.equal((await t.call('GET', u, undefined, MEMBER)).status, 404); }
  for (const [cookie, want] of [['', 401], [MEMBER, 404]] as const) for (const [m, u] of [['POST', R], ['POST', `${R}/ABCD/join`], ['GET', `${R}/ABCD`], ['POST', `${R}/ABCD`]]) assert.equal((await t.call(m, u, m === 'POST' ? { key: A } : undefined, cookie)).status, want, `${m} ${u}`);
  assert.equal((await t.call('GET', `${P}/server.ts`)).status, 404); assert.equal((await t.call('GET', `${P}/private/words.json`)).status, 404); assert.equal((await t.call('GET', `${P}/health`, undefined, '')).text, 'ok');
});
test('two phones share a room, a third can’t come in, and no move is lost', async () => {
  const made = (await t.call('POST', R, { key: A })).json, at = `${R}/${made.code}`; assert.match(made.code, /^[A-Z]{4}$/); assert.equal((await t.call('GET', at, undefined, OTHER, B)).status, 403);
  const second = (await t.call('POST', `${R}/${made.code.toLowerCase()}/join`, { key: B }, OTHER)).json; assert.equal(second.seat, 1); assert.deepEqual(second.players.map((p: any) => p.name), ['Singer', 'Other']);
  assert.equal((await t.call('POST', `${at}/join`, { key: B }, OTHER)).json.seat, 1, 'coming back keeps the seat'); assert.equal((await t.call('POST', `${at}/join`, { key: C })).status, 409);
  assert.equal((await t.call('POST', at, { key: A, v: 0, state: { g: 'x', n: 1 } })).json.v, 1);
  const late = (await t.call('POST', at, { key: B, v: 0, state: { g: 'x', n: 9 } })).json; assert.equal(late.late, true); assert.deepEqual(late.state, { g: 'x', n: 1 });
  const seen = (await t.call('GET', `${at}?v=0`, undefined, OTHER, B)).json; assert.deepEqual(seen.state, { g: 'x', n: 1 }); assert.ok(!('state' in (await t.call('GET', `${at}?v=1`, undefined, OTHER, B)).json)); assert.ok(!JSON.stringify(seen).includes(A), 'the other phone’s key isn’t shared');
  assert.equal((await t.call('POST', at, { key: A, v: 1, state: [] })).status, 400); assert.equal((await t.call('POST', at, { key: A, v: 1, state: { a: 'x'.repeat(150_001) } })).status, 413); assert.equal((await t.call('POST', R, { key: 'short' })).status, 400); assert.equal((await t.call('GET', `${R}/ZZZZ`, undefined, OWNER, A)).status, 404);
});
test('there are never too many rooms', async () => {
  const first = (await t.call('POST', R, { key: 'f'.repeat(24) })).json.code; for (let i = 0; i < 40; i++) await t.call('POST', R, { key: `k${i}`.padEnd(24, 'z') });
  assert.equal((await t.call('GET', `${R}/${first}`, undefined, OWNER, 'f'.repeat(24))).status, 404);
});
test('her saved things: the latest wins, only for her', async () => {
  const S = `${P}/saved`; assert.equal((await t.call('GET', S, undefined, OTHER)).status, 404); assert.equal((await t.call('POST', S, { items: { jar: { t: 5, v: ['a'] } } })).json.jar.v[0], 'a');
  assert.deepEqual((await t.call('POST', S, { items: { jar: { t: 3, v: ['old'] }, bingo: { t: 1, v: [1] } } })).json.jar.v, ['a']); assert.deepEqual((await t.call('GET', S)).json.bingo.v, [1]); assert.equal((await t.call('POST', S, { items: { '../x': { t: 9, v: 1 } } })).status, 400); assert.equal((await t.call('POST', S, { items: { big: { t: 9, v: 'x'.repeat(40_001) } } })).status, 400);
  await t.call('POST', S, { items: { jar: { t: 8, v: ['b'] } } }); await t.call('POST', S, { items: { jar: { t: 9, v: null } } }); assert.deepEqual((await t.sql('SELECT key, v FROM saved_before')).map((r) => [r.key, r.v]), [['jar', ['a']]], 'how the day began is kept');
});
test('two phones at the same moment: one move wins, the other is told', async () => {
  const { code } = (await t.call('POST', R, { key: A })).json; await t.call('POST', `${R}/${code}/join`, { key: B }, OTHER); const all = await Promise.all(Array.from({ length: 12 }, (_, i) => t.call('POST', `${R}/${code}`, { key: i % 2 ? B : A, v: 0, state: { g: 'x', n: i } }, i % 2 ? OTHER : OWNER))); assert.equal(all.filter((r) => !r.json.late).length, 1); assert.ok(all.every((r) => r.json.v === 1));
  const both = await Promise.all([['d', OWNER], ['e', OTHER], ['g', OWNER]].map(([k, who]) => t.call('POST', `${R}/${code}/join`, { key: k.repeat(24) }, who))); assert.ok(both.every((r) => r.status === 409));
});
test('shared lists', async () => {
  const S = `${P}/shared`, add = (list: string, text: string, more = {}) => t.call('POST', S, { op: 'add', list, text, ...more }, OTHER); const one = (await add('bucket', 'See the sea')).json.bucket[0]; assert.equal(one.by, 'Other'); assert.equal((await add('bucket', 'see the SEA')).json.bucket.length, 1);
  assert.equal((await t.call('POST', S, { op: 'done', list: 'bucket', id: one.id })).json.bucket[0].done, true); assert.equal((await add('questions', 'No options')).status, 400); assert.equal((await add('questions', 'Tea?', { options: ['Yes', 'No'] })).json.questions[0].options.length, 2); assert.equal((await add('secrets', 'x')).status, 400); assert.equal((await t.call('POST', S, { op: 'remove', list: 'bucket', id: one.id })).json.bucket.length, 0); assert.equal((await t.call('GET', S, undefined, MEMBER)).status, 404);
});
test('the midnight note is only for her, and says nothing before its time', async () => {
  const r = await t.call('GET', `${P}/midnight`); assert.equal((await t.call('GET', `${P}/midnight`, undefined, OTHER)).status, 404); assert.ok(Date.parse('2027-01-01T00:00:00+05:30') === r.json.at); if (r.json.now < r.json.at) assert.ok(!('note' in r.json));
});
test('nothing private can be committed', () => { const root = path.join(import.meta.dirname, '..'); assert.match(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), /^private$/m); assert.match(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), /^data$/m); assert.match(fs.readFileSync(path.join(root, '.dockerignore'), 'utf8'), /^private$/m); const own = path.join(root, 'private', 'words.json'); if (!fs.existsSync(own)) return; const w = JSON.parse(fs.readFileSync(own, 'utf8')), page = ['games', 'lib', 'app/api/2027'].flatMap((d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).filter((x) => x.isFile()).map((x) => fs.readFileSync(path.join(root, d, x.name), 'utf8'))).join('\n'); for (const [, line] of w.months) assert.ok(!page.includes(line)); assert.ok(!page.includes(w.name)); });

// What people make here: hers, what two of them share, and one sung line a month.
import fs from 'node:fs';
import path from 'node:path';
import example from '../words.example.json';
import { Problem } from './answer';
import { q, together } from './db';
import type { Me } from './me';

/** Her own things, from each phone she uses. For each one, the latest wins, and the day before is kept for two weeks. */
type Saved = Record<string, { t: number; v: unknown }>;
export const saved = async (): Promise<Saved> => Object.fromEntries((await q('SELECT key, t, v FROM saved')).map((r) => [r.key, { t: Number(r.t), v: r.v }]));
export async function save(b: any) {
  const items = b.items && typeof b.items === 'object' ? (Object.entries(b.items) as [string, any][]) : []; for (const [k, x] of items) if (!/^[a-z0-9-]{1,24}$/.test(k) || !Number.isFinite(x?.t) || JSON.stringify(x.v ?? null).length > 40_000) throw new Problem(400, 'Bad request');
  if (items.length) await together(async (q) => {
    await q('LOCK TABLE saved IN SHARE ROW EXCLUSIVE MODE');
    for (const [k, x] of items) {
      const t = Math.min(Math.floor(x.t), Date.now()), [old] = await q('SELECT t FROM saved WHERE key = $1', [k]); if (t <= Number(old?.t ?? 0)) continue;
      if (old) await q(`INSERT INTO saved_before SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date, key, t, v FROM saved WHERE key = $1 ON CONFLICT DO NOTHING`, [k]);
      await q('INSERT INTO saved (key, t, v) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET t = excluded.t, v = excluded.v', [k, t, JSON.stringify(x.v ?? null)]);
    }
    if (Number((await q('SELECT coalesce(sum(length(v::text)), 0) n FROM saved'))[0].n) > 400_000) throw new Problem(413, 'There’s no more room to save.');
    await q(`DELETE FROM saved_before WHERE day < now() - interval '14 days'`);
  });
  return saved();
}
/** Lists for the two of them. A removed line stays in the database, out of sight. */
const LISTS = ['bucket', 'films', 'questions', 'lines'];
export async function lists() {
  const out: Record<string, object[]> = Object.fromEntries(LISTS.map((l) => [l, []]));
  for (const r of await q('SELECT id, list, text, by, done, options FROM lines WHERE removed IS NULL ORDER BY n')) out[r.list]?.push({ id: r.id, text: r.text, by: r.by, ...(r.done ? { done: true } : {}), ...(r.options ? { options: r.options } : {}) }); return out;
}
export async function change(me: Me, b: any) {
  if (!LISTS.includes(b.list)) throw new Problem(400, 'Bad request');
  if (b.op === 'add') {
    const text = String(b.text ?? '').trim().slice(0, 200), options = Array.isArray(b.options) ? b.options.map((o: unknown) => String(o).trim().slice(0, 60)).filter(Boolean).slice(0, 4) : null;
    if (!text || (b.list === 'questions' && (options?.length ?? 0) < 2)) throw new Problem(400, 'Write something first.');
    if (Number((await q('SELECT count(*) n FROM lines WHERE list = $1 AND removed IS NULL', [b.list]))[0].n) >= 200) throw new Problem(400, 'This list is full.');
    await q('INSERT INTO lines (list, text, by, options) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [b.list, text, me.name, options && JSON.stringify(options)]);
  } else {
    if (!/^[0-9a-f-]{36}$/.test(String(b.id))) throw new Problem(400, 'Bad request');
    if (b.op === 'done') await q('UPDATE lines SET done = NOT done WHERE id = $1 AND list = $2', [b.id, b.list]); else if (b.op === 'remove') await q('UPDATE lines SET removed = now() WHERE id = $1 AND list = $2', [b.id, b.list]); else throw new Problem(400, 'Bad request');
  }
  return lists();
}
export const month = (v: string) => { if (!/^(\d|1[01])$/.test(v)) throw new Problem(400, 'Bad request'); return Number(v); };
export const voices = async () => Object.fromEntries((await q('SELECT month FROM voices')).map((r) => [r.month, 1]));
export async function voice(m: number) { const [r] = await q('SELECT type, audio FROM voices WHERE month = $1', [m]); if (!r) throw new Problem(404, 'Not found'); return r as { type: string; audio: Buffer }; }
/** Recording again keeps the one before it. */
export const keepVoice = (m: number, type: string, audio: Buffer) => q('INSERT INTO voices (month, type, audio) VALUES ($1, $2, $3) ON CONFLICT (month) DO UPDATE SET before = voices.audio, before_type = voices.type, type = excluded.type, audio = excluded.audio, at = now()', [m, type, audio]);

/** The words written for her are on the server only, never in the code. */
const mine = (f: string) => path.join(/*turbopackIgnore: true*/ process.env.PRIVATE_DIR ?? '/private', f);
export function words(): { name: string; months: [string, string][]; photo?: number } { const f = process.env.WORDS ?? mine('words.json'); return fs.existsSync(/*turbopackIgnore: true*/ f) ? JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ f, 'utf8')) : (example as any); }
const AT = () => Date.parse(process.env.MIDNIGHT ?? '2027-01-01T00:00:00+05:30');
/** Nothing of the note leaves the server before midnight in India. */
/** Her film, once it's midnight. */
export function film() { const f = mine('film.mp4'); return Date.now() >= AT() && fs.existsSync(/*turbopackIgnore: true*/ f) ? f : null; }
export function midnight() { const at = AT(), f = mine('midnight.json'), there = fs.existsSync(/*turbopackIgnore: true*/ f), now = Date.now(); return { now, at, there, ...(there && now >= at ? { note: JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ f, 'utf8')), film: !!film() } : {}) }; }

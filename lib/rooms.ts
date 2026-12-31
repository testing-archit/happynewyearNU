// Rooms for two phones. A room with two people stays for two weeks after the last move, so a game can be played a turn at a time.
import crypto from 'node:crypto';
import { Problem } from './answer';
import { q, together } from './db';
import type { Me } from './me';

interface Seat { key: string; name: string }
interface Room { code: string; seats: Seat[]; v: number; state: string; at: Date }
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MOST = 40, BIG = 150_000, FRESH = `at > now() - CASE WHEN json_array_length(seats) > 1 THEN interval '14 days' ELSE interval '3 hours' END`;
/** When each phone last looked. Only worth knowing now, so it never reaches the database. */
const all = globalThis as unknown as { looked?: Map<string, number> }, looked = (all.looked ??= new Map());
export const key = (v: unknown) => { if (typeof v !== 'string' || !/^[\w-]{16,64}$/.test(v)) throw new Problem(400, 'Bad request'); return v; };
export const codeOf = (v: string) => { if (!/^[A-Za-z]{4}$/.test(v)) throw new Problem(404, 'Not found'); return v.toUpperCase(); };
const found = (r?: Room) => { if (!r) throw new Problem(404, 'That room wasn’t found. Check the code.'); return r; };
const seatOf = (r: Room, k: string) => { const i = r.seats.findIndex((s) => s.key === k); if (i < 0) throw new Problem(403, 'You’re not in this room.'); if (looked.size > 500) looked.clear(); looked.set(k, Date.now()); return i; };
/** The state is only sent when it's newer than what the phone already has. */
const view = (r: Room, seat: number, has = -1) => ({ code: r.code, seat, v: r.v, now: Date.now(), players: r.seats.map((s) => ({ name: s.name, here: Date.now() - (looked.get(s.key) ?? 0) < 8000 })), ...(has === r.v ? {} : { state: JSON.parse(r.state) }) });
const get = async (code: string) => found((await q<Room>(`SELECT * FROM rooms WHERE code = $1 AND ${FRESH}`, [code]))[0]);

export async function make(me: Me, k: string) {
  await q(`DELETE FROM rooms WHERE NOT (${FRESH}) OR (json_array_length(seats) = 1 AND seats->0->>'key' = $1)`, [k]);
  await q(`DELETE FROM rooms WHERE code IN (SELECT code FROM rooms ORDER BY at DESC OFFSET $1)`, [MOST - 1]);
  for (;;) { const code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''), [r] = await q<Room>(`INSERT INTO rooms (code, seats, state) VALUES ($1, $2, '{"g":""}') ON CONFLICT DO NOTHING RETURNING *`, [code, JSON.stringify([{ key: k, name: me.name }])]); if (r) return view(r, seatOf(r, k)); }
}
export const join = (me: Me, code: string, k: string) => together(async (q) => {
  const r = found((await q<Room>(`SELECT * FROM rooms WHERE code = $1 AND ${FRESH} FOR UPDATE`, [code]))[0]);
  if (!r.seats.some((s) => s.key === k)) { if (r.seats.length > 1) throw new Problem(409, 'This room already has two people.'); r.seats.push({ key: k, name: me.name }); await q('UPDATE rooms SET seats = $2, at = now() WHERE code = $1', [code, JSON.stringify(r.seats)]); }
  return view(r, seatOf(r, k));
});
/** Someone waiting in a room keeps it open, noted once a minute. */
export async function look(code: string, k: string, has: number) { const r = await get(code), seat = seatOf(r, k); if (Date.now() - r.at.getTime() > 60_000) await q('UPDATE rooms SET at = now() WHERE code = $1', [code]); return view(r, seat, has); }
/** Both phones can move at once: the later one gets the newer state back and tries its move again on that. */
export async function move(code: string, b: any) {
  const k = key(b.key), r = await get(code), seat = seatOf(r, k); if (b.v !== r.v) return { ...view(r, seat), late: true };
  if (!b.state || typeof b.state !== 'object' || Array.isArray(b.state)) throw new Problem(400, 'Bad request');
  const state = JSON.stringify(b.state); if (state.length > BIG) throw new Problem(413, 'That got too big. Start a new game.');
  const [now] = await q<Room>('UPDATE rooms SET state = $3, v = v + 1, at = now() WHERE code = $1 AND v = $2 RETURNING *', [code, r.v, state]); if (now) return view(now, seat, now.v);
  return { ...view(await get(code), seat), late: true };
}

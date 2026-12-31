// New Year pages for a private app. A site of its own: it only asks the app who is signed in.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { load, store } from './store.ts';

const APP = process.env.APP_URL ?? 'http://avni:4170', AT = '/api/2027', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', ALONE = 3 * 36e5, IDLE = 14 * 864e5, MOST = 40, BIG = 150_000;
const RULES = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data: blob:; media-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
class Problem extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
interface Me { name: string; role: string; owner: boolean }

/** Asked again after half a minute, so signing out in the app works here too. */
const known = new Map<string, { me: Me | null; at: number }>();
async function whoIs(req: IncomingMessage): Promise<Me | null> {
  const c = /(?:^|;\s*)avni=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]; if (!c) return null;
  const k = crypto.createHash('sha256').update(c).digest('hex'), hit = known.get(k); if (hit && Date.now() - hit.at < 30_000) return hit.me;
  const res = await fetch(`${APP}/api/me`, { headers: { cookie: `avni=${c}` }, signal: AbortSignal.timeout(5000) }).catch(() => null); if (!res?.ok) throw new Problem(503, 'The app isn’t answering. Try again in a bit.');
  const me = ((await res.json()) as { me: Me | null }).me; if (known.size > 200) known.clear(); known.set(k, { me, at: Date.now() }); return me;
}

interface Seat { key: string; name: string; seen: number }
interface Room { seats: Seat[]; v: number; state: string; at: number }
/** A room with two people stays for two weeks after the last move, so a game can be played a turn at a time. */
const rooms = new Map<string, Room>(Object.entries(load<Record<string, Room>>('rooms', {}))), gone = (r: Room) => Date.now() - r.at > (r.seats.length > 1 ? IDLE : ALONE);
let waiting: NodeJS.Timeout | undefined;
const keepRooms = (now = false) => { clearTimeout(waiting); waiting = undefined; if (now) return store('rooms', Object.fromEntries(rooms)); waiting = setTimeout(() => keepRooms(true), 3000); waiting.unref(); };
const key = (v: unknown) => { if (typeof v !== 'string' || !/^[\w-]{16,64}$/.test(v)) throw new Problem(400, 'Bad request'); return v; };
const find = (code: string) => { const r = rooms.get(code); if (!r || gone(r)) throw new Problem(404, 'That room wasn’t found. Check the code.'); return r; };
const seatOf = (r: Room, k: string) => { const i = r.seats.findIndex((s) => s.key === k); if (i < 0) throw new Problem(403, 'You’re not in this room.'); r.seats[i].seen = r.at = Date.now(); return i; };
/** The state is only sent when it's newer than what the phone already has. */
const view = (code: string, r: Room, seat: number, has = -1) => ({ code, seat, v: r.v, now: Date.now(), players: r.seats.map((s) => ({ name: s.name, here: Date.now() - s.seen < 8000 })), ...(has === r.v ? {} : { state: JSON.parse(r.state) }) });
function make(me: Me, k: string) {
  const now = Date.now(); for (const [c, r] of rooms) if (gone(r) || (r.seats.length === 1 && r.seats[0].key === k)) rooms.delete(c);
  if (rooms.size >= MOST) rooms.delete([...rooms].sort((a, b) => a[1].at - b[1].at)[0][0]);
  let code = ''; do code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const r: Room = { seats: [{ key: k, name: me.name, seen: now }], v: 0, state: '{"g":""}', at: now }; rooms.set(code, r); keepRooms(); return view(code, r, 0);
}
function join(me: Me, code: string, k: string) {
  const r = find(code); if (!r.seats.some((s) => s.key === k)) { if (r.seats.length > 1) throw new Problem(409, 'This room already has two people.'); r.seats.push({ key: k, name: me.name, seen: Date.now() }); keepRooms(); }
  return view(code, r, seatOf(r, k));
}
/** Both phones can move at once: the later one gets the newer state back and tries its move again on that. */
function move(code: string, b: any) {
  const r = find(code), seat = seatOf(r, key(b.key)); if (b.v !== r.v) return { ...view(code, r, seat), late: true };
  if (!b.state || typeof b.state !== 'object' || Array.isArray(b.state)) throw new Problem(400, 'Bad request');
  const state = JSON.stringify(b.state); if (state.length > BIG) throw new Problem(413, 'That got too big. Start a new game.');
  r.state = state; r.v++; keepRooms(); return view(code, r, seat, r.v);
}

/** Her own things, from each phone she uses. For each one, the latest wins. */
type Saved = Record<string, { t: number; v: unknown }>;
function save(b: any): Saved {
  const all = load<Saved>('saved', {}), items = b.items && typeof b.items === 'object' ? (Object.entries(b.items) as [string, any][]) : []; let changed = false;
  for (const [k, x] of items) { if (!/^[a-z0-9-]{1,24}$/.test(k) || !Number.isFinite(x?.t) || JSON.stringify(x.v ?? null).length > 40_000) throw new Problem(400, 'Bad request'); if (x.t > (all[k]?.t ?? 0)) { all[k] = { t: Math.min(x.t, Date.now()), v: x.v ?? null }; changed = true; } }
  if (JSON.stringify(all).length > 400_000) throw new Problem(413, 'There’s no more room to save.'); if (changed) store('saved', all); return all;
}
/** Lists for the two of them. */
interface Line { id: string; text: string; by: string; done?: boolean; options?: string[] }
const LISTS = ['bucket', 'films', 'questions', 'lines'], lists = () => ({ bucket: [], films: [], questions: [], lines: [], ...load<Record<string, Line[]>>('shared', {}) }) as Record<string, Line[]>;
function change(me: Me, b: any) {
  const all = lists(), list = LISTS.includes(b.list) ? all[b.list] : null; if (!list) throw new Problem(400, 'Bad request');
  if (b.op === 'add') {
    const text = String(b.text ?? '').trim().slice(0, 200), options = Array.isArray(b.options) ? b.options.map((o: unknown) => String(o).trim().slice(0, 60)).filter(Boolean).slice(0, 4) : undefined;
    if (!text || (b.list === 'questions' && (options?.length ?? 0) < 2)) throw new Problem(400, 'Write something first.'); if (list.length >= 200) throw new Problem(400, 'This list is full.');
    if (!list.some((l) => l.text.toLowerCase() === text.toLowerCase())) list.push({ id: crypto.randomUUID(), text, by: me.name, ...(options ? { options } : {}) });
  } else { const i = list.findIndex((l) => l.id === b.id); if (i < 0) return all; if (b.op === 'done') list[i].done = !list[i].done; else if (b.op === 'remove') list.splice(i, 1); else throw new Problem(400, 'Bad request'); }
  store('shared', all); return all;
}
/** One sung line a month, only for her. */
const VOICES = path.join(process.env.DATA_DIR ?? path.join(import.meta.dirname, 'data'), 'voice'), clip = (n: string) => path.join(VOICES, n);
const voices = () => Object.fromEntries(fs.existsSync(VOICES) ? fs.readdirSync(VOICES).filter((f) => /^\d+\.audio$/.test(f)).map((f) => [parseInt(f), 1]) : []);
async function keepVoice(n: string, req: IncomingMessage) {
  const type = /^audio\/(mp4|webm|ogg|aac|mpeg)\b/.exec(req.headers['content-type'] ?? '')?.[0]; if (!type || Number(n) > 11) throw new Problem(400, 'Bad request');
  const parts: Buffer[] = []; let size = 0; for await (const b of req) { size += b.length; if (size > 1_500_000) throw new Problem(413, 'That recording is too long.'); parts.push(b); } if (size < 200) throw new Problem(400, 'That recording is empty.');
  fs.mkdirSync(VOICES, { recursive: true }); if (fs.existsSync(clip(`${n}.audio`))) fs.renameSync(clip(`${n}.audio`), clip(`${n}.before`)); fs.writeFileSync(clip(`${n}.audio`), Buffer.concat(parts)); fs.writeFileSync(clip(`${n}.type`), type); return voices();
}
/** Nothing of the note leaves the server before midnight in India. */
const MIDNIGHT = Date.parse(process.env.MIDNIGHT ?? '2027-01-01T00:00:00+05:30');
function midnight() { const f = path.join(import.meta.dirname, 'private', 'midnight.json'), there = fs.existsSync(f), now = Date.now(); return { now, at: MIDNIGHT, there, ...(there && now >= MIDNIGHT ? { note: JSON.parse(fs.readFileSync(f, 'utf8')) } : {}) }; }

async function read(req: IncomingMessage) {
  if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new Problem(400, 'Bad request');
  const parts: Buffer[] = []; let size = 0; for await (const b of req) { size += b.length; if (size > 3 * BIG) throw new Problem(413, 'That got too big. Start a new game.'); parts.push(b); }
  try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); if (v && typeof v === 'object') return v; } catch { /* below */ } throw new Problem(400, 'Bad request');
}
/** The name and the twelve messages are private, so they aren't in the repo: see README. */
const words = (): { name: string; months: [string, string][]; photo?: number } => { const own = path.join(import.meta.dirname, 'private', 'words.json'); return JSON.parse(fs.readFileSync(process.env.WORDS ?? (fs.existsSync(own) ? own : path.join(import.meta.dirname, 'words.example.json')), 'utf8')); };
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const part = (f: string) => fs.readFileSync(path.join(import.meta.dirname, 'pages', f), 'utf8');
function html(res: ServerResponse, name: string) {
  let page = fs.readFileSync(path.join(import.meta.dirname, 'pages', `${name}.html`), 'utf8').replace('/*KIT*/', () => part('fonts.css') + part('kit.css')).replace('/*LABELS*/', () => part('kit.js')).replace('/*MORE*/', () => part('more.js'));
  if (name === 'lanterns') { const w = words(); page = page.replace('__NAME__', () => safe(w.name)).replace('__PHOTO__', () => String(Number.isInteger(w.photo) ? w.photo : -1)).replace('__MONTHS__', () => JSON.stringify(w.months).replace(/</g, '\\u003c')); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': RULES }); res.end(page);
}
const go = (res: ServerResponse, to: string) => { res.writeHead(302, { Location: to }); res.end(); };

export const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()', 'Strict-Transport-Security': 'max-age=31536000' })) res.setHeader(k, v);
  try {
    const url = new URL(req.url ?? '/', 'http://x'), m = req.method === 'HEAD' ? 'GET' : req.method, p = url.pathname.replace(/\/$/, '');
    if (p === `${AT}/health`) return void res.end('ok');
    const room = /^\/api\/2027\/rooms\/([A-Za-z]{4})(\/join)?$/.exec(p), code = room?.[1].toUpperCase() ?? '', page = m === 'GET' && (p === AT || p === `${AT}/together`), me = await whoIs(req);
    if (!me) { if (page) return go(res, '/'); throw new Problem(401, 'Sign in to the app first.'); }
    if (me.role !== 'admin') throw new Problem(404, 'Not found');
    // The lanterns are only hers. Anyone else who may be here gets the games for two.
    if (page) return p === AT ? (me.owner ? html(res, 'lanterns') : go(res, `${AT}/together`)) : html(res, 'together');
    let out: unknown, voice: string | undefined;
    if (m === 'POST' && p === `${AT}/rooms`) out = make(me, key((await read(req)).key));
    else if (m === 'POST' && room?.[2]) out = join(me, code, key((await read(req)).key));
    else if (m === 'POST' && room) out = move(code, await read(req));
    else if (m === 'GET' && room && !room[2]) { const r = find(code); out = view(code, r, seatOf(r, key(req.headers['x-seat'])), Number(url.searchParams.get('v') ?? -1)); }
    else if (p === `${AT}/shared`) out = m === 'POST' ? change(me, await read(req)) : lists();
    else if (me.owner && p === `${AT}/saved`) out = m === 'POST' ? save(await read(req)) : load<Saved>('saved', {});
    else if (me.owner && m === 'GET' && p === `${AT}/voice`) out = voices();
    else if (me.owner && (voice = /^\/api\/2027\/voice\/(\d{1,2})$/.exec(p)?.[1])) { if (m === 'POST') out = await keepVoice(voice, req); else { if (!fs.existsSync(clip(`${voice}.audio`))) throw new Problem(404, 'Not found'); res.writeHead(200, { 'Content-Type': fs.readFileSync(clip(`${voice}.type`), 'utf8') }); return void res.end(fs.readFileSync(clip(`${voice}.audio`))); } }
    else if (me.owner && m === 'GET' && p === `${AT}/midnight`) out = midnight();
    else throw new Problem(404, 'Not found');
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e instanceof Error ? e.message : 'Unknown error');
    if (res.headersSent) return void res.destroy();
    res.writeHead(e instanceof Problem ? e.status : 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: e instanceof Problem ? e.message : 'Something went wrong. Try again.' }));
  }
});
if (import.meta.main) { server.listen(Number(process.env.PORT ?? 4180), process.env.HOST ?? '127.0.0.1'); for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { keepRooms(true); process.exit(0); }); }

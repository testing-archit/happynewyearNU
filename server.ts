// New Year pages for a private app. A site of its own: it only asks the app who is signed in.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';

const APP = process.env.APP_URL ?? 'http://avni:4170', AT = '/api/2027', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', IDLE = 3 * 36e5, MOST = 40, BIG = 150_000;
const RULES = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
class Problem extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
interface Me { name: string; role: string; owner: boolean }

/** Asked again after half a minute, so signing out in the app works here too. */
const known = new Map<string, { me: Me | null; at: number }>();
async function whoIs(req: IncomingMessage): Promise<Me | null> {
  const c = /(?:^|;\s*)avni=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1]; if (!c) return null;
  const k = crypto.createHash('sha256').update(c).digest('hex'), hit = known.get(k); if (hit && Date.now() - hit.at < 30_000) return hit.me;
  const res = await fetch(`${APP}/api/me`, { headers: { cookie: `avni=${c}` }, signal: AbortSignal.timeout(5000) }).catch(() => null); if (!res?.ok) throw new Problem(503, 'App se baat nahi ho pa rahi. Thodi der mein try karo.');
  const me = ((await res.json()) as { me: Me | null }).me; if (known.size > 200) known.clear(); known.set(k, { me, at: Date.now() }); return me;
}

interface Seat { key: string; name: string; seen: number }
interface Room { seats: Seat[]; v: number; state: string; at: number }
/** Rooms are only kept in memory, and go after a while. */
const rooms = new Map<string, Room>();
const key = (v: unknown) => { if (typeof v !== 'string' || !/^[\w-]{16,64}$/.test(v)) throw new Problem(400, 'Bad request'); return v; };
const find = (code: string) => { const r = rooms.get(code); if (!r || Date.now() - r.at > IDLE) throw new Problem(404, 'Ye room nahi mila. Code phir se dekho.'); return r; };
const seatOf = (r: Room, k: string) => { const i = r.seats.findIndex((s) => s.key === k); if (i < 0) throw new Problem(403, 'Is room mein tum nahi ho.'); r.seats[i].seen = r.at = Date.now(); return i; };
/** The state is only sent when it's newer than what the phone already has. */
const view = (code: string, r: Room, seat: number, has = -1) => ({ code, seat, v: r.v, now: Date.now(), players: r.seats.map((s) => ({ name: s.name, here: Date.now() - s.seen < 8000 })), ...(has === r.v ? {} : { state: JSON.parse(r.state) }) });
function make(me: Me, k: string) {
  const now = Date.now(); for (const [c, r] of rooms) if (now - r.at > IDLE || (r.seats.length === 1 && r.seats[0].key === k)) rooms.delete(c);
  if (rooms.size >= MOST) rooms.delete([...rooms].sort((a, b) => a[1].at - b[1].at)[0][0]);
  let code = ''; do code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const r: Room = { seats: [{ key: k, name: me.name, seen: now }], v: 0, state: '{"g":""}', at: now }; rooms.set(code, r); return view(code, r, 0);
}
function join(me: Me, code: string, k: string) {
  const r = find(code); if (!r.seats.some((s) => s.key === k)) { if (r.seats.length > 1) throw new Problem(409, 'Is room mein do log pehle se hain.'); r.seats.push({ key: k, name: me.name, seen: Date.now() }); }
  return view(code, r, seatOf(r, k));
}
/** Both phones can move at once: the later one gets the newer state back and tries its move again on that. */
function move(code: string, b: any) {
  const r = find(code), seat = seatOf(r, key(b.key)); if (b.v !== r.v) return { ...view(code, r, seat), late: true };
  if (!b.state || typeof b.state !== 'object' || Array.isArray(b.state)) throw new Problem(400, 'Bad request');
  const state = JSON.stringify(b.state); if (state.length > BIG) throw new Problem(413, 'Ye bahut bada ho gaya. Naya khel shuru karo.');
  r.state = state; r.v++; return view(code, r, seat, r.v);
}

async function read(req: IncomingMessage) {
  if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new Problem(400, 'Bad request');
  const parts: Buffer[] = []; let size = 0; for await (const b of req) { size += b.length; if (size > 2 * BIG) throw new Problem(413, 'Ye bahut bada ho gaya. Naya khel shuru karo.'); parts.push(b); }
  try { const v = JSON.parse(Buffer.concat(parts).toString('utf8')); if (v && typeof v === 'object') return v; } catch { /* below */ } throw new Problem(400, 'Bad request');
}
/** The name and the twelve messages are private, so they aren't in the repo: see README. */
const words = (): { name: string; months: [string, string][] } => { const own = path.join(import.meta.dirname, 'private', 'words.json'); return JSON.parse(fs.readFileSync(process.env.WORDS ?? (fs.existsSync(own) ? own : path.join(import.meta.dirname, 'words.example.json')), 'utf8')); };
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const part = (f: string) => fs.readFileSync(path.join(import.meta.dirname, 'pages', f), 'utf8');
function html(res: ServerResponse, name: string) {
  let page = fs.readFileSync(path.join(import.meta.dirname, 'pages', `${name}.html`), 'utf8').replace('/*KIT*/', () => part('fonts.css') + part('kit.css')).replace('/*LABELS*/', () => part('kit.js'));
  if (name === 'lanterns') { const w = words(); page = page.replace('__NAME__', () => safe(w.name)).replace('__MONTHS__', () => JSON.stringify(w.months).replace(/</g, '\\u003c')); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': RULES }); res.end(page);
}
const go = (res: ServerResponse, to: string) => { res.writeHead(302, { Location: to }); res.end(); };

export const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()', 'Strict-Transport-Security': 'max-age=31536000' })) res.setHeader(k, v);
  try {
    const url = new URL(req.url ?? '/', 'http://x'), m = req.method === 'HEAD' ? 'GET' : req.method, p = url.pathname.replace(/\/$/, '');
    if (p === `${AT}/health`) return void res.end('ok');
    const room = /^\/api\/2027\/rooms\/([A-Za-z]{4})(\/join)?$/.exec(p), code = room?.[1].toUpperCase() ?? '', page = m === 'GET' && (p === AT || p === `${AT}/together`), me = await whoIs(req);
    if (!me) { if (page) return go(res, '/'); throw new Problem(401, 'Pehle app mein sign in karo.'); }
    if (me.role !== 'admin') throw new Problem(404, 'Not found');
    // The lanterns are only hers. Anyone else who may be here gets the games for two.
    if (page) return p === AT ? (me.owner ? html(res, 'lanterns') : go(res, `${AT}/together`)) : html(res, 'together');
    let out: unknown;
    if (m === 'POST' && p === `${AT}/rooms`) out = make(me, key((await read(req)).key));
    else if (m === 'POST' && room?.[2]) out = join(me, code, key((await read(req)).key));
    else if (m === 'POST' && room) out = move(code, await read(req));
    else if (m === 'GET' && room && !room[2]) { const r = find(code); out = view(code, r, seatOf(r, key(req.headers['x-seat'])), Number(url.searchParams.get('v') ?? -1)); }
    else throw new Problem(404, 'Not found');
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e instanceof Error ? e.message : 'Unknown error');
    if (res.headersSent) return void res.destroy();
    res.writeHead(e instanceof Problem ? e.status : 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: e instanceof Problem ? e.message : 'Kuch gadbad hui. Phir se karo.' }));
  }
});
if (import.meta.main) { server.listen(Number(process.env.PORT ?? 4180), process.env.HOST ?? '127.0.0.1'); for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => process.exit(0)); }

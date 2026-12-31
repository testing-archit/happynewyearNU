// A stand-in for the app, which only answers who is signed in, and the real built site in front of it with a database of its own.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import pg from 'pg';
export const OWNER = 'avni=owner', OTHER = 'avni=other', MEMBER = 'avni=member', ROOT = path.join(import.meta.dirname, '..');
const DB = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:test@127.0.0.1:55432/postgres';
const PEOPLE: Record<string, object> = { [OWNER]: { name: 'Singer', role: 'admin', owner: true, email: 'singer@example.com' }, [OTHER]: { name: 'Other', role: 'admin', owner: false }, [MEMBER]: { name: 'Member', role: 'member', owner: false } };
const freePort = () => new Promise<number>((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => r(port)); }); });
const sql = async (url: string, text: string, args: unknown[] = []) => { const c = new pg.Client({ connectionString: url }); await c.connect(); try { return (await c.query(text, args)).rows; } finally { await c.end(); } };
export async function start(env: Record<string, string> = {}) {
  const name = `t_${crypto.randomBytes(5).toString('hex')}`, own = new URL(DB); own.pathname = `/${name}`; await sql(DB, `CREATE DATABASE ${name}`);
  const port = await freePort(), base = `http://127.0.0.1:${port}`;
  // The site only owns /api/2027. The app answers everything else, as Caddy does on the server.
  const app = http.createServer((req, res) => { if (req.url === '/api/me') { res.setHeader('Content-Type', 'application/json'); return void res.end(JSON.stringify({ me: PEOPLE[req.headers.cookie ?? ''] ?? null })); }
    if (!req.url!.startsWith('/api/2027')) { res.setHeader('Content-Type', 'text/html'); return void res.end('<h1>The app</h1>'); }
    req.pipe(http.request(base + req.url, { method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode!, r.headers); r.pipe(res); }).on('error', () => res.destroy())); });
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r)); const front = `http://127.0.0.1:${(app.address() as net.AddressInfo).port}`;
  const site = spawn(process.execPath, [path.join(ROOT, '.next/standalone/server.js')], { env: { ...process.env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port), APP_URL: front, DATABASE_URL: own.href, WORDS: process.env.WORDS ?? path.join(ROOT, 'words.example.json'), PRIVATE_DIR: path.join(ROOT, 'test'), ...env }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; ; i++) { if ((await fetch(`${base}/api/2027/health`).catch(() => null))?.ok) break; if (i > 150) throw new Error('The site did not start. Build it first, and start the test database.'); await new Promise((r) => setTimeout(r, 100)); }
  const call = async (method: string, url: string, body?: unknown, cookie = OWNER, seat = '') => { const res = await fetch(front + url, { method, redirect: 'manual', headers: { cookie, ...(seat ? { 'x-seat': seat } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), text = await res.text(); return { status: res.status, headers: res.headers, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() }; };
  return { base: front, call, sql: (text: string, args?: unknown[]) => sql(own.href, text, args), stop: async () => { app.close(); app.closeAllConnections(); const out = new Promise((r) => site.once('exit', r)); site.kill(); await out; await sql(DB, `DROP DATABASE ${name} WITH (FORCE)`); } };
}

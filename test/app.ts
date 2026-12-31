// A stand-in for the app, which only answers who is signed in, and the real server in front of it.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
export const OWNER = 'avni=owner', OTHER = 'avni=other', MEMBER = 'avni=member';
const PEOPLE: Record<string, object> = { [OWNER]: { name: 'Singer', role: 'admin', owner: true, email: 'singer@example.com' }, [OTHER]: { name: 'Other', role: 'admin', owner: false }, [MEMBER]: { name: 'Member', role: 'member', owner: false } };
export async function start() {
  const app = http.createServer((req, res) => { res.setHeader('Content-Type', req.url === '/api/me' ? 'application/json' : 'text/html'); res.end(req.url === '/api/me' ? JSON.stringify({ me: PEOPLE[req.headers.cookie ?? ''] ?? null }) : '<h1>The app</h1>'); });
  await new Promise<void>((r) => app.listen(0, '127.0.0.1', r)); process.env.APP_URL = `http://127.0.0.1:${(app.address() as any).port}`; process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'newyear-')); process.env.WORDS ??= path.join(import.meta.dirname, '..', 'words.example.json');
  const { server } = await import('../server.ts'); await new Promise<void>((r) => server.listen(0, '127.0.0.1', r)); const dir = process.env.DATA_DIR!, base = `http://127.0.0.1:${(server.address() as any).port}`;
  const call = async (method: string, url: string, body?: unknown, cookie = OWNER, seat = '') => { const res = await fetch(base + url, { method, redirect: 'manual', headers: { cookie, ...(seat ? { 'x-seat': seat } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), text = await res.text(); return { status: res.status, headers: res.headers, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() }; };
  return { base, dir, call, stop: () => { for (const s of [app, server]) { s.close(); s.closeAllConnections(); } fs.rmSync(process.env.DATA_DIR!, { recursive: true, force: true }); } };
}

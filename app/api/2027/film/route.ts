import fs from 'node:fs';
import { Readable } from 'node:stream';
import { answer, Problem } from '@/lib/answer';
import { film } from '@/lib/kept';

export const dynamic = 'force-dynamic';
/** Sent in pieces: an iPhone won't play a film that can't be asked for that way. */
export const GET = (req: Request) => answer(async () => {
  const f = film(); if (!f) throw new Problem(404, 'Not found'); const size = fs.statSync(/*turbopackIgnore: true*/ f).size, head = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store' };
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? ''), part = !!r && !!(r[1] || r[2]), from = !part ? 0 : r![1] ? Number(r![1]) : Math.max(0, size - Number(r![2])), to = part && r![1] && r![2] ? Math.min(Number(r![2]), size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { ...head, 'Content-Range': `bytes */${size}` } });
  return new Response(Readable.toWeb(fs.createReadStream(/*turbopackIgnore: true*/ f, { start: from, end: to })) as ReadableStream, { status: part ? 206 : 200, headers: { ...head, 'Content-Length': String(to - from + 1), ...(part ? { 'Content-Range': `bytes ${from}-${to}/${size}` } : {}) } });
}, 'owner');

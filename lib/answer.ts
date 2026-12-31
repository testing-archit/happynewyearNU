// How every address here answers.
import { whoIs, type Me } from './me';

export class Problem extends Error { status: number; constructor(status: number, message: string) { super(message); this.status = status; } }
const NO = { 'Cache-Control': 'no-store' };
/** Runs f for someone who may be here, and turns a problem into a sentence they can read. */
export async function answer(f: (me: Me) => Promise<unknown>, only: 'owner' | 'admins' = 'admins'): Promise<Response> {
  try {
    const me = await whoIs(); if (!me) throw new Problem(401, 'Sign in to the app first.'); if (me.role !== 'admin' || (only === 'owner' && !me.owner)) throw new Problem(404, 'Not found');
    const out = await f(me); return out instanceof Response ? out : Response.json(out, { headers: NO });
  } catch (e) {
    if (!(e instanceof Problem)) console.error(e instanceof Error ? e.message : 'Unknown error');
    return Response.json({ error: e instanceof Problem ? e.message : 'Something went wrong. Try again.' }, { status: e instanceof Problem ? e.status : 500, headers: NO });
  }
}
/** Stops reading as soon as it is too long. */
export async function bytes(req: Request, most: number, said: string) {
  const parts: Uint8Array[] = []; let size = 0; if (req.body) for await (const b of req.body as unknown as AsyncIterable<Uint8Array>) { size += b.length; if (size > most) throw new Problem(413, said); parts.push(b); } return Buffer.concat(parts);
}
export async function body(req: Request): Promise<any> {
  if (!/^application\/json/.test(req.headers.get('content-type') ?? '')) throw new Problem(400, 'Bad request');
  try { const v = JSON.parse((await bytes(req, 450_000, 'That got too big. Start a new game.')).toString('utf8')); if (v && typeof v === 'object') return v; } catch (e) { if (e instanceof Problem) throw e; } throw new Problem(400, 'Bad request');
}

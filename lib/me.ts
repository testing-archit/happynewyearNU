// Who is here. The app knows; this site only asks it.
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { Problem } from './answer';

export interface Me { name: string; role: string; owner: boolean }
const all = globalThis as unknown as { known?: Map<string, { me: Me | null; at: number }> }, known = (all.known ??= new Map());
/** Asked again after half a minute, so signing out in the app works here too. */
export async function whoIs(): Promise<Me | null> {
  const c = (await cookies()).get('avni')?.value; if (!c || !/^[\w-]+$/.test(c)) return null;
  const k = crypto.createHash('sha256').update(c).digest('hex'), hit = known.get(k); if (hit && Date.now() - hit.at < 30_000) return hit.me;
  const res = await fetch(`${process.env.APP_URL ?? 'http://avni:4170'}/api/me`, { headers: { cookie: `avni=${c}` }, cache: 'no-store', signal: AbortSignal.timeout(5000) }).catch(() => null); if (!res?.ok) throw new Problem(503, 'The app isn’t answering. Try again in a bit.');
  const me = ((await res.json()) as { me: Me | null }).me; if (known.size > 200) known.clear(); known.set(k, { me, at: Date.now() }); return me;
}

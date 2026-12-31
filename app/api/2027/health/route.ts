import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';
/** Fine only when the database answers too. */
export async function GET() { try { await q('SELECT 1'); return new Response('ok', { headers: { 'Cache-Control': 'no-store' } }); } catch (e) { console.error('Health:', (e as Error).message); return new Response('the database is not answering', { status: 503 }); } }

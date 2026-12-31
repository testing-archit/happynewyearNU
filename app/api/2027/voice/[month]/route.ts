import { answer, bytes, Problem } from '@/lib/answer';
import { keepVoice, month, voice, voices } from '@/lib/kept';

export const dynamic = 'force-dynamic';
type At = { params: Promise<{ month: string }> };
export const GET = (_: Request, { params }: At) => answer(async () => { const r = await voice(month((await params).month)); return new Response(new Uint8Array(r.audio), { headers: { 'Content-Type': r.type, 'Cache-Control': 'no-store' } }); }, 'owner');
export const POST = (req: Request, { params }: At) => answer(async () => {
  const m = month((await params).month), type = /^audio\/(mp4|webm|ogg|aac|mpeg)\b/.exec(req.headers.get('content-type') ?? '')?.[0]; if (!type) throw new Problem(400, 'Bad request');
  const audio = await bytes(req, 1_500_000, 'That recording is too long.'); if (audio.length < 200) throw new Problem(400, 'That recording is empty.'); await keepVoice(m, type, audio); return voices();
}, 'owner');

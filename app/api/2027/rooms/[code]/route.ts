import { answer, body } from '@/lib/answer';
import { codeOf, key, look, move } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
type At = { params: Promise<{ code: string }> };
export const GET = (req: Request, { params }: At) => answer(async () => look(codeOf((await params).code), key(req.headers.get('x-seat')), Number(new URL(req.url).searchParams.get('v') ?? -1)));
export const POST = (req: Request, { params }: At) => answer(async () => move(codeOf((await params).code), await body(req)));

import { answer, body } from '@/lib/answer';
import { key, make } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
export const POST = (req: Request) => answer(async (me) => make(me, key((await body(req)).key)));

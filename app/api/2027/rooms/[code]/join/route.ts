import { answer, body } from '@/lib/answer';
import { codeOf, join, key } from '@/lib/rooms';

export const dynamic = 'force-dynamic';
export const POST = (req: Request, { params }: { params: Promise<{ code: string }> }) => answer(async (me) => join(me, codeOf((await params).code), key((await body(req)).key)));

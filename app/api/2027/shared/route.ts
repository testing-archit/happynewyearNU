import { answer, body } from '@/lib/answer';
import { change, lists } from '@/lib/kept';

export const dynamic = 'force-dynamic';
export const GET = () => answer(lists);
export const POST = (req: Request) => answer(async (me) => change(me, await body(req)));

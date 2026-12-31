import { answer, body } from '@/lib/answer';
import { save, saved } from '@/lib/kept';

export const dynamic = 'force-dynamic';
export const GET = () => answer(saved, 'owner');
export const POST = (req: Request) => answer(async () => save(await body(req)), 'owner');

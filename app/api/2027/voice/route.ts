import { answer } from '@/lib/answer';
import { voices } from '@/lib/kept';

export const dynamic = 'force-dynamic';
export const GET = () => answer(voices, 'owner');

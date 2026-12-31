import { answer } from '@/lib/answer';
import { midnight } from '@/lib/kept';

export const dynamic = 'force-dynamic';
export const GET = () => answer(async () => midnight(), 'owner');

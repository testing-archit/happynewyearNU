// The lanterns are only hers. Anyone else who may be here gets the games for two.
import { notFound, redirect } from 'next/navigation';
import { words } from '@/lib/kept';
import { whoIs } from '@/lib/me';
import { Lanterns } from './lanterns';
import '@/styles/lanterns.css';

export const dynamic = 'force-dynamic';
export default async function Page() {
  const me = await whoIs(); if (!me) redirect('/'); if (me.role !== 'admin') notFound(); if (!me.owner) redirect('/api/2027/together');
  const w = words(); return <Lanterns name={w.name} months={w.months} photo={Number.isInteger(w.photo) ? w.photo! : -1} />;
}

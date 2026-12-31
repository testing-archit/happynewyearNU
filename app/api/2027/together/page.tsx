import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { whoIs } from '@/lib/me';
import { Together } from './together';
import '@/styles/together.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Games for two' };
export default async function Page() { const me = await whoIs(); if (!me) redirect('/'); if (me.role !== 'admin') notFound(); return <Together />; }

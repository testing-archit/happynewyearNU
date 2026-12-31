'use client';
import { useEffect } from 'react';

export function Together() {
  useEffect(() => { void import('@/games/together.js').then((g) => { g.default(); document.documentElement.dataset.ready = ''; }); }, []);
  return <main><nav><a className="b" href="/">Back to app</a><button className="b" id="menu" hidden>Change game</button></nav><h1 id="t" /><div id="who" className="who" hidden /><p id="msg" role="status" /><div id="v" /></main>;
}

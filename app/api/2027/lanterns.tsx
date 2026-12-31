'use client';
// The scene is drawn here once. After that the games move it themselves, so React has nothing to redraw.
import { useEffect } from 'react';

const GLASS: [string, string, string][] = [['#ffc23d', '#ff8412', 'lan0'], ['#ff9d6b', '#f0307c', 'lan1'], ['#ffb04a', '#f2541b', 'lan2']];
export function Lanterns({ name, months, photo }: { name: string; months: [string, string][]; photo: number }) {
  useEffect(() => { void import('@/games/lanterns.js').then((g) => { g.default({ months, photo }); document.documentElement.dataset.ready = ''; }); }, []); // eslint-disable-line
  return <>
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
      <radialGradient id="halo"><stop stopColor="#ff9a2e" stopOpacity=".5" /><stop offset="1" stopColor="#ff7a1a" stopOpacity="0" /></radialGradient>
      {GLASS.map(([mid, edge, id]) => <radialGradient key={id} id={id} cx=".5" cy=".92" r="1"><stop stopColor="#fff3c4" /><stop offset=".38" stopColor={mid} /><stop offset="1" stopColor={edge} /></radialGradient>)}
    </defs></svg>
    <main suppressHydrationWarning>
      <svg className="far" id="stars" aria-hidden="true" />
      <svg className="land" viewBox="0 0 1200 90" preserveAspectRatio="none" aria-hidden="true"><path fill="#1a0b2e" d="M0 90V58Q120 30 260 50T520 44T760 54T980 34T1200 52V90Z" /><path fill="#07070c" d="M0 90V76Q200 66 420 74T860 72T1200 76V90Z" /></svg>
      <div className="water" id="water" aria-hidden="true" />
      <canvas id="sky" aria-hidden="true" />
      <header><h1>2027</h1><p id="to-name">{`for ${name}`}</p><p id="say" aria-live="polite">One lantern for each month. Open it, read it, let it fly.</p></header>
      <div id="all" />
      <section id="end" hidden><h2>The whole sky is yours.<br />Happy New Year!</h2><button className="go" id="again">Fly them again</button></section>
      <a id="back" href="/" hidden>Back</a>
      <button id="mid" hidden />
      <button id="play">Games</button>
    </main>
    <dialog id="games" aria-labelledby="gh"><nav><button className="soft" id="gb">All games</button><button className="soft" id="gs" /><button className="soft" id="gx">Lanterns</button></nav><h2 id="gh" /><div id="gv" /></dialog>
    <dialog id="note" aria-labelledby="m"><h2 id="m" /><p id="t" /><ul id="pr" hidden /><video id="film" hidden controls playsInline preload="metadata" aria-label="Your New Year film" /><button className="soft" id="full" hidden>Full screen</button><button className="go" id="fly">Let it fly</button></dialog>
  </>;
}

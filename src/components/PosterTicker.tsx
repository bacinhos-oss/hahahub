import React, { useMemo } from 'react';
import { Show } from '../types';
import { isSampleShow, SampleRibbon } from './Mascot';

const Poster: React.FC<{ show: Show; onClick: () => void }> = ({ show, onClick }) => (
  <button
    onClick={onClick}
    className="group relative flex-shrink-0 w-36 sm:w-44 md:w-52 aspect-[2/3] overflow-hidden bg-brand-surface snap-start text-left"
  >
    {isSampleShow(show) && <SampleRibbon />}
    <img
      src={show.imageUrl}
      alt={(show as any).englishTitle || show.title}
      loading="lazy"
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
    />
    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-90" />
    <div className="absolute bottom-0 left-0 right-0 p-3">
      <p className="text-[9px] font-bold uppercase tracking-widest text-white/60 mb-0.5">{show.genre}</p>
      <h3 className="text-sm font-bold uppercase leading-tight text-white line-clamp-2">{(show as any).englishTitle || show.title}</h3>
    </div>
    <div className="absolute inset-0 ring-0 group-hover:ring-2 ring-inset ring-white/70 transition-all" />
  </button>
);

/** Endless strip of the latest posters. Shows no count on purpose (members only). */
const PosterTicker: React.FC<{ shows: Show[]; title?: string; onOpen: () => void }> = ({ shows, title = 'In the catalog', onOpen }) => {
  const latest = useMemo(() => shows.filter(s => s.imageUrl).slice(0, 12), [shows]);
  if (latest.length === 0) return null;
  return (
    <section className="pt-10 pb-16 relative overflow-hidden">
      <style>{`
        @keyframes ticker { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
        .ticker-track { display: flex; gap: 16px; animation: ticker 40s linear infinite; width: max-content; }
        .ticker-track:hover { animation-play-state: paused; }
      `}</style>
      <div className="px-4 md:px-12 max-w-[1500px] mx-auto flex items-baseline justify-between mb-4">
        <h2 className="text-xl md:text-2xl font-black uppercase italic tracking-tight text-white">{title}</h2>
        <button onClick={onOpen} className="text-xs font-black uppercase italic tracking-widest text-white/50 hover:text-white transition-colors">See more →</button>
      </div>
      <div className="ticker-track">
        {[...latest, ...latest].map((s, i) => <Poster key={i} show={s} onClick={onOpen} />)}
      </div>
    </section>
  );
};

export default PosterTicker;

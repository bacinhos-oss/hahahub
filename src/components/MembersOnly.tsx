import React from 'react';
import Navigation from './Navigation';
import Footer from './Footer';
import { Page } from '../types';
import { requestMembership } from '../lib/requestMembership';

// Members only: what a visitor sees instead of the catalog or the Mission page.
const MembersOnly: React.FC<{ onNavigate: (page: Page) => void; activePage?: Page; title?: string }> = ({ onNavigate, activePage = 'discovery', title = 'Behind the curtain.' }) => (
  <div className="flex flex-col min-h-screen bg-brand-black">
    <Navigation activePage={activePage} onNavigate={onNavigate} />
    <main className="pt-32 pb-20 px-4 md:px-12 flex-1 flex items-center">
      <div className="max-w-3xl mx-auto w-full border-2 border-brand-yellow/60 bg-brand-surface px-6 py-14 md:py-20 text-center">
        <span className="material-symbols-outlined text-brand-yellow text-5xl mb-4 block">lock</span>
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white/40 mb-3">Members only</p>
        <h1 className="text-3xl md:text-5xl font-black uppercase italic tracking-tight text-white mb-4">{title}</h1>
        <p className="text-white/60 font-bold italic leading-relaxed max-w-xl mx-auto mb-10">The Laff Exchange is open to approved members only: producers, theatres, agencies and festivals who make comedy for a living. Tell us who you are and we will let you in.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button onClick={() => requestMembership(onNavigate)} className="bg-white text-black font-black px-8 py-4 text-sm uppercase tracking-widest italic border-2 border-black hover:bg-brand-yellow transition-colors">Request membership</button>
          <button onClick={() => onNavigate('login')} className="text-white/60 hover:text-white font-black px-8 py-4 text-sm uppercase tracking-widest italic transition-colors">Members: log in</button>
        </div>
      </div>
    </main>
    <Footer onNavigate={onNavigate} />
  </div>
);

export default MembersOnly;

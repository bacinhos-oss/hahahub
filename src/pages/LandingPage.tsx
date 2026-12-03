import React from 'react';
import Footer from '../components/Footer';
import { Page } from '../types';
import { Logo } from '../components/Logo';
import FloatingColors from '../components/FloatingColors'
import { requestMembership } from '../lib/requestMembership';

interface LandingPageProps {
  onNavigate: (page: Page) => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const join = () => onNavigate('login');
  const request = () => requestMembership(onNavigate);

  return (
    <div className="flex flex-col w-full bg-brand-black overflow-x-hidden">

      {/* NAV */}
      <header className="fixed top-0 z-50 w-full bg-gradient-to-b from-black via-black/80 to-transparent">
        <div className="max-w-[1500px] mx-auto px-4 md:px-12 py-4 flex items-center justify-between">
          <div className="flex items-center gap-10">
            <button onClick={() => onNavigate('landing')} className="min-w-0">
              <Logo idle height={30} className="md:hidden" />
              <Logo idle height={44} className="hidden md:block" />
            </button>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={join} className="bg-white text-black font-black px-4 md:px-6 py-2 text-xs md:text-sm uppercase tracking-widest italic whitespace-nowrap hover:bg-brand-pink hover:text-white transition-colors">
              Sign in
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="relative min-h-[100svh] flex items-end md:items-center overflow-hidden">
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(ellipse 60% 70% at 85% 20%, rgba(239,73,134,0.28), transparent 60%), radial-gradient(ellipse 55% 60% at 100% 85%, rgba(25,155,191,0.25), transparent 60%), radial-gradient(ellipse 50% 60% at 60% 100%, rgba(251,162,27,0.18), transparent 60%), radial-gradient(ellipse 45% 55% at 20% 0%, rgba(131,57,152,0.22), transparent 60%)' }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-brand-black via-brand-black/60 to-brand-black/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-brand-black/80 via-transparent to-transparent" />
          <FloatingColors />

          <div className="relative w-full max-w-[1500px] mx-auto px-4 md:px-12 pt-32 pb-16 md:pb-24">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.35em] text-white/60 mb-5">
              International Comedy Theatre Producers Platform
            </p>
            <h1 className="font-display text-white text-5xl sm:text-7xl md:text-8xl leading-[0.9] tracking-tight mb-5">
              The Laff<br />Exchange
            </h1>
            <p className="font-display text-xl sm:text-2xl md:text-3xl uppercase tracking-[0.12em] mb-8">
              <span className="text-brand-yellow">Tickle.</span>{' '}
              <span className="text-brand-pink">Set up.</span>{' '}
              <span className="text-brand-cyan">Punch.</span>
            </p>
            <p className="text-base md:text-lg text-white/70 max-w-2xl mb-10 leading-relaxed">
              HahaHub is the international professional network for theatre comedy producers. Showcase productions, discover new titles, connect directly with fellow producers, and create new licensing opportunities.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <button onClick={request} className="bg-white text-black font-black px-8 py-4 text-sm md:text-base uppercase tracking-widest italic hover:bg-brand-pink hover:text-white transition-colors">
                Request membership
              </button>
            </div>
            <p className="mt-8 text-xs font-bold uppercase tracking-widest text-white/40">
              Members only · By approval
            </p>
          </div>
        </section>

      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
};

export default LandingPage;

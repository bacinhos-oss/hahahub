import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Page } from '../types';
import { Logo } from './Logo';
import { SpectrumBar } from './SpectrumBar';
import { FlagSI, FlagEU } from './Flags';
import { openCookieSettings } from './CookieBanner';
import { OPERATOR, OPERATOR_ADDRESS } from '../lib/operator';

interface FooterProps {
  onNavigate: (page: Page) => void;
}

const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  // Members only: the catalog and Mission links show only to signed-in members
  const [member, setMember] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setMember(!!data.session)).catch(() => {});
  }, []);
  const link = 'text-xs font-bold italic text-white/50 hover:text-white transition-colors';
  return (
    <footer className="bg-brand-black mt-auto">
      <SpectrumBar height={6} />
      <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <Logo height={32} />
          <nav className="flex flex-wrap gap-x-6 gap-y-3">
            {member && <button onClick={() => onNavigate('discovery')} className={link}>Catalog</button>}
            {member && <button onClick={() => onNavigate('about')} className={link}>Mission</button>}
            {member && <button onClick={() => onNavigate('faq')} className={link}>FAQ</button>}
            <button onClick={() => onNavigate('privacy')} className={link}>Privacy</button>
            <button onClick={() => onNavigate('terms')} className={link}>Terms</button>
            <button onClick={openCookieSettings} className={link}>Cookies</button>
            <a href="mailto:info@hahahub.art" className="text-xs font-bold italic text-brand-cyan hover:text-white transition-colors">info@hahahub.art</a>
            <a href="https://www.instagram.com/hahahub.art/" target="_blank" rel="noopener noreferrer" className={link}>Instagram</a>
          </nav>
        </div>
        <div className="border-t border-white/10 pt-6 md:pr-44 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">© {new Date().getFullYear()} HahaHub · All laughs reserved</p>
          <p className="flex flex-wrap items-center gap-2 text-[10px] font-bold italic text-white/35">
            <span className="flex items-center gap-1.5"><FlagSI height={12} /><FlagEU height={12} /></span>
            <span>Operated by {OPERATOR.name} · {OPERATOR_ADDRESS}, EU</span>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

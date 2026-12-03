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
  return (
    <footer className="bg-brand-black mt-auto">
      <SpectrumBar height={8} />
      <div className="py-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-10">
            {/* Brand */}
            <div className="space-y-4">
              <Logo height={40} />
              <p className="text-[11px] font-bold italic text-white/40 leading-relaxed">
                The global producer-to-producer comedy rights exchange. No agents. No middlemen.
              </p>
            </div>

            {/* Platform */}
            <div className="space-y-4">
              <h4 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40 italic">
                <span className="inline-block w-2.5 h-2.5 bg-spectrum-pink" />
                Platform
              </h4>
              <div className="flex flex-col gap-3">
                {member && <button onClick={() => onNavigate('discovery')} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-pink transition-colors">The Laff Exchange</button>}
                {member && <button onClick={() => onNavigate('about')} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-pink transition-colors">Mission</button>}
                <button onClick={() => onNavigate('faq')} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-pink transition-colors">FAQ</button>
                {!member && <button onClick={() => onNavigate('login')} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-pink transition-colors">Sign In</button>}
              </div>
            </div>

            {/* Legal */}
            <div className="space-y-4">
              <h4 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40 italic">
                <span className="inline-block w-2.5 h-2.5 bg-spectrum-orange" />
                Legal
              </h4>
              <div className="flex flex-col gap-3">
                <button onClick={() => onNavigate('privacy')} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-orange transition-colors">Privacy Policy</button>
                <button onClick={() => onNavigate('terms')} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-orange transition-colors">Terms of Service</button>
                <button onClick={openCookieSettings} className="text-left text-xs font-bold italic text-white/60 hover:text-spectrumLight-orange transition-colors">Cookie settings</button>
              </div>
            </div>

            {/* Contact */}
            <div className="space-y-4">
              <h4 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/40 italic">
                <span className="inline-block w-2.5 h-2.5 bg-spectrum-teal" />
                Contact
              </h4>
              <div className="flex flex-col gap-3">
                <a href="mailto:info@hahahub.art" className="text-xs font-bold italic text-brand-cyan hover:text-white transition-colors">info@hahahub.art</a>
                <a href="mailto:legal@hahahub.art" className="text-xs font-bold italic text-white/60 hover:text-spectrumLight-teal transition-colors">legal@hahahub.art</a>
                <a href="https://www.instagram.com/hahahub.art/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold italic text-white/60 hover:text-spectrumLight-pink transition-colors">Instagram @hahahub.art</a>
                <p className="flex items-center gap-2 text-[10px] font-bold italic text-white/40"><FlagSI height={12} /><FlagEU height={12} /> Ljubljana, Slovenia, EU</p>
              </div>
            </div>
          </div>

          <div className="border-t-2 border-white/10 pt-8 md:pr-44 flex flex-col md:flex-row justify-between items-center gap-4 text-center md:text-left">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">© {new Date().getFullYear()} HAHAHUB. All laughs reserved.</p>
            <p className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold italic text-white/35">
              <span className="flex items-center gap-1.5"><FlagSI height={12} /><FlagEU height={12} /></span>
              <span>Operated by {OPERATOR.name} · {OPERATOR_ADDRESS}, EU</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

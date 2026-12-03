import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Members only: every new member waits here until the admin approves them.
// Approve = they get an email and can log in with the email and password they chose.

type Status = 'pending' | 'approved' | 'declined';
interface Application {
  id: string; email: string; name: string; role: string; company: string; country: string;
  website: string; note: string; created_at: string; status: Status;
}

const fmt = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const link = (w: string) => {
  const v = (w || '').trim();
  if (!v) return '';
  if (v.startsWith('@')) return `https://instagram.com/${v.slice(1)}`;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

const AdminApplications: React.FC<{ onPendingCount?: (n: number) => void }> = ({ onPendingCount }) => {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    const { data: list, error: e1 } = await supabase.from('membership_applications').select('*').order('created_at', { ascending: false });
    if (e1) { setError('Could not load requests. Did you run SQL 16-approval.sql? ' + e1.message); setLoading(false); return; }
    const ids = (list || []).map((a: any) => a.id);
    const status: Record<string, Status> = {};
    if (ids.length) {
      const { data: profs } = await supabase.from('profiles').select('id, approval_status').in('id', ids);
      (profs || []).forEach((p: any) => { status[p.id] = (p.approval_status || 'pending') as Status; });
    }
    const merged = (list || []).map((a: any) => ({ ...a, status: status[a.id] || 'pending' })) as Application[];
    setApps(merged);
    onPendingCount?.(merged.filter(a => a.status === 'pending').length);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const decide = async (a: Application, next: Status) => {
    const who = a.name || a.email;
    const msg = next === 'approved'
      ? `Approve ${who}?\n\nThey get a welcome email with their 2 invitation codes and can log in with the email and password they chose.`
      : `Decline ${who}?\n\nNo email is sent. They will see "not approved" if they try to log in. You can approve them later.`;
    if (!window.confirm(msg)) return;
    setBusy(a.id);
    const { error: e } = await supabase.from('profiles').update({ approval_status: next }).eq('id', a.id);
    if (e) { alert('Could not save: ' + e.message); setBusy(null); return; }
    if (next === 'approved' && a.email) {
      // Their 2 personal invitation codes go into the welcome email
      let codes: string[] = [];
      try {
        const { data: issued } = await supabase.rpc('hh_issue_codes', { p_member: a.id });
        codes = (issued || []).filter((c: any) => !c.used_by).map((c: any) => c.code);
      } catch (e) { console.error(e); }
      try {
        const res = await fetch('/api/send-email', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'application_approved', to: a.email, data: { name: a.name || '', codes } })
        });
        if (!res.ok) alert('Approved, but the email did not go out. Let them know yourself.');
      } catch { alert('Approved, but the email did not go out. Let them know yourself.'); }
    }
    const updated = apps.map(x => x.id === a.id ? { ...x, status: next } : x);
    setApps(updated);
    onPendingCount?.(updated.filter(x => x.status === 'pending').length);
    setBusy(null);
  };

  const pending = apps.filter(a => a.status === 'pending');
  const done = apps.filter(a => a.status !== 'pending');

  const card = (a: Application) => (
    <div key={a.id} className={`border-2 p-4 md:p-5 ${a.status === 'pending' ? 'border-brand-yellow/60' : 'border-white/10'}`}>
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-black uppercase italic text-white break-words">{a.name || '—'}</p>
            {a.status !== 'pending' && (
              <span className={`text-[9px] font-black uppercase px-2 py-0.5 ${a.status === 'approved' ? 'bg-brand-cyan text-black' : 'bg-white/10 text-white/60'}`}>{a.status}</span>
            )}
          </div>
          <p className="text-white/40 text-xs italic break-all">{a.email}</p>
          <p className="text-white/80 text-sm font-bold italic">
            {[a.role, a.company, a.country].filter(Boolean).join(' · ') || '—'}
          </p>
          {a.website && (
            <a href={link(a.website)} target="_blank" rel="noopener noreferrer" className="text-brand-cyan text-xs font-bold italic break-all hover:underline">{a.website}</a>
          )}
          {a.note && <p className="text-white/60 text-sm italic leading-relaxed border-l-2 border-white/10 pl-3 mt-2 whitespace-pre-wrap">{a.note}</p>}
          <p className="text-white/20 text-[10px] uppercase tracking-widest pt-1">Requested {fmt(a.created_at)}</p>
        </div>
        <div className="flex md:flex-col gap-2 flex-shrink-0">
          {a.status !== 'approved' && (
            <button disabled={busy === a.id} onClick={() => decide(a, 'approved')}
              className="px-4 py-2 text-[10px] font-black uppercase italic bg-brand-cyan text-black border-2 border-brand-cyan hover:bg-white hover:border-white transition-all disabled:opacity-40 flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">check</span>Approve
            </button>
          )}
          {a.status === 'pending' && (
            <button disabled={busy === a.id} onClick={() => decide(a, 'declined')}
              className="px-4 py-2 text-[10px] font-black uppercase italic text-white/50 border-2 border-white/20 hover:text-white hover:border-white transition-all disabled:opacity-40 flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">close</span>Decline
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (loading) return <p className="text-brand-yellow font-black uppercase italic animate-pulse">Loading...</p>;
  if (error) return <p className="text-brand-pink font-black italic">{error}</p>;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h3 className="font-black uppercase italic text-brand-yellow">Waiting for you <span className="text-white/30">({pending.length})</span></h3>
        {pending.length === 0
          ? <p className="text-white/30 font-black uppercase italic text-sm">No new requests.</p>
          : pending.map(card)}
      </div>
      {done.length > 0 && (
        <div className="space-y-3">
          <button onClick={() => setShowDone(v => !v)} className="text-white/40 hover:text-white text-xs font-black uppercase italic tracking-widest">
            {showDone ? '▾' : '▸'} Decided <span className="text-white/20">({done.length})</span>
          </button>
          {showDone && done.map(card)}
        </div>
      )}
    </div>
  );
};

export default AdminApplications;

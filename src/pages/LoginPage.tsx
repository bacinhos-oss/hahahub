import { Logo } from '../components/Logo';
import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { track } from '../lib/analytics'
import { normalizeEmail } from '../lib/normalizeEmail'
import { User } from '../types'

const ADMIN_EMAIL = 'bacinhos@gmail.com'

interface Props {
  onSuccess: (isPaid: boolean) => void
  onBack: () => void
  setCurrentUser: (user: User) => void
  adminMode?: boolean
}

const LoginPage: React.FC<Props> = ({ onSuccess, onBack, setCurrentUser, adminMode = false }) => {
  const [isNew, setIsNew] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [isResetMode, setIsResetMode] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [fromInviteLink, setFromInviteLink] = useState(false)
  // Membership request (members only: the admin approves every new member)
  const [role, setRole] = useState('')
  const [company, setCompany] = useState('')
  const [country, setCountry] = useState('')
  const [website, setWebsite] = useState('')
  const [note, setNote] = useState('')
  const [requestSent, setRequestSent] = useState(false)
  const [inviteCode, setInviteCode] = useState('')


  useEffect(() => {
    const hash = window.location.hash.substring(1)
    const params = new URLSearchParams(hash)
    if (params.get('type') === 'recovery') setIsResetMode(true)
    // Invite emails link to #signup so first-time producers land directly
    // on the Sign Up tab instead of Log In (which would fail with no
    // account yet).
    if (hash === 'signup') { setIsNew(true); setFromInviteLink(true) }
    // "Request membership" buttons open the request tab directly
    try { if (sessionStorage.getItem('hh_request')) { sessionStorage.removeItem('hh_request'); setIsNew(true) } } catch { /* private mode */ }
    // "Have an invitation code?" on the landing page: put the cursor in the code field
    try { if (sessionStorage.getItem('hh_focus_code')) { sessionStorage.removeItem('hh_focus_code'); setTimeout(() => document.getElementById('invite-code')?.focus(), 150) } } catch { /* private mode */ }
    // Code from a member's invitation link
    try { const c = sessionStorage.getItem('hh_invite_code'); if (c) { sessionStorage.removeItem('hh_invite_code'); setInviteCode(c) } } catch { /* private mode */ }
  }, [])

  const handleForgotPassword = async () => {
    if (!email) { setError('Please enter your email address first.'); return }
    setLoading(true)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: 'https://www.hahahub.art/login' })
    if (resetError) setError(resetError.message)
    else setResetSent(true)
    setLoading(false)
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    if (updateError) setError(updateError.message)
    else { setError('Password updated! You can now sign in.'); setIsResetMode(false); setPassword('') }
    setLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isNew) {
        // Several real producers (and even Baco himself, testing) have
        // accidentally typed their email into the Name field — it then
        // gets stored and displayed as their "name" everywhere. Catch it
        // before it happens again instead of just hoping people notice.
        if (/\S+@\S+\.\S+/.test(name)) {
          setError('That looks like an email address. Please enter your name or production company in the Name field.')
          setLoading(false)
          return
        }
        const signupEmail = email.trim().toLowerCase()
        // Invitation code from a member: check it before creating the account
        const code = inviteCode.trim().toUpperCase()
        if (code) {
          const { data: ok } = await supabase.rpc('hh_check_invite', { p_code: code })
          if (!ok) {
            setError('This invitation code is not valid or has already been used. Check it, or leave the field empty to send a normal request.')
            setLoading(false)
            return
          }
        }
        // Dot-stripped form used ONLY to find a matching pending invite —
        // Gmail folds dots for delivery, so an invite sent to one variant
        // should still match a signup using another. The account itself is
        // created with signupEmail (below), so future logins (which do a
        // plain trim/lowercase match against what Supabase actually stored)
        // keep working normally, regardless of how this invite was typed.
        const inviteLookupEmail = normalizeEmail(email)
        // Check if invited — ilike + trim guards against casing/whitespace
        // mismatches between what the admin typed and what the user types,
        // which previously left registered users stuck showing 'pending'.
        const { data: invite } = await supabase.from('invitations').select('id, plan, type').ilike('email', inviteLookupEmail).eq('status', 'pending').maybeSingle()
        const isAdmin = signupEmail === ADMIN_EMAIL
        // MEMBERS ONLY: anyone can apply; invited people are approved at once, everyone else waits for the admin
        const { data, error: signUpError } = await supabase.auth.signUp({ email: signupEmail, password })
        if (signUpError) throw signUpError
        track('sign_up', { method: 'email', invited: invite ? 'yes' : 'no' })
        if (data.user) {
          const isPaid = true
          const userType = 'roar'
          const isFounding = invite?.type === 'founding'
          if (invite) {
            const { error: updateError } = await supabase.from('invitations').update({ status: 'used' }).eq('id', invite.id)
            if (updateError) console.error('Failed to mark invitation as used:', updateError)
          }
          const { error: profileError } = await supabase.from('profiles').upsert([{ id: data.user.id, name: name.toUpperCase(), email: signupEmail, is_paid: isPaid, is_founding: isFounding, user_type: userType, favorites: [], uploaded_show_ids: [], onboarded: false }], { onConflict: 'id' })
          if (profileError) {
            console.error('Profile creation failed:', profileError)
            setError('Something went wrong creating your account. Please contact info@hahahub.art so we can fix it.')
            setLoading(false)
            return
          }
          // A member's invitation code: membership straight away
          let viaCode = false
          if (code) {
            const { data: redeemed } = await supabase.rpc('hh_redeem_invite', { p_code: code })
            viaCode = !!redeemed
          }
          // Approved straight away (invited) or waiting for the admin? The database decides.
          const { data: fresh } = await supabase.from('profiles').select('approval_status').eq('id', data.user.id).maybeSingle()
          if (!isAdmin && fresh?.approval_status !== 'approved') {
            const app = { name: name.toUpperCase(), email: signupEmail, role, company: company.trim(), country: country.trim(), website: website.trim(), note: note.trim() }
            const { error: appError } = await supabase.from('membership_applications').upsert([{ id: data.user.id, ...app }], { onConflict: 'id' })
            if (appError) console.error('Application save failed:', appError)
            const send = (type: string, to: string) => fetch('/api/send-email', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type, to, data: app })
            }).catch(e => console.error(type + ' email failed:', e))
            await Promise.all([send('application_received', signupEmail), send('application_new', 'info@hahahub.art')])
            track('membership_request', { role })
            await supabase.auth.signOut()
            setRequestSent(true)
            setLoading(false)
            return
          }
          if (viaCode) {
            // Let the admin know who came in with an invitation
            fetch('/api/send-email', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: 'application_new', to: 'info@hahahub.art', data: { name: name.toUpperCase(), email: signupEmail, role, company: company.trim(), country: country.trim(), website: website.trim(), note: note.trim(), inviteCode: code } })
            }).catch(() => {})
            track('membership_via_invite', { role })
          }
          if (isPaid) {
            // Send founding welcome email — only to actual founding members,
            // not every invited/admin paid signup.
            const houseAccounts = ['bacinhos@gmail.com', 'batocaninmaj@gmail.com', 'usmerjeni.prosti.cas@gmail.com'];
            // Everyone gets the same member welcome. Titles (Founding, Special) are given by hand in Admin.
            if (!isAdmin && !houseAccounts.includes(signupEmail)) {
              try {
                await fetch('/api/send-email', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'welcome', to: signupEmail, data: { name: name.toUpperCase(), email: signupEmail } })
                });
              } catch (e) { console.error('Welcome email failed:', e) }
            }
            // Invited or admin — skip payment
            setCurrentUser({
              id: data.user.id, email: signupEmail, name: name.toUpperCase(), role: isAdmin ? 'admin' : 'Producer',
              avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${signupEmail}`,
              isPaid: true, isAdmin, plan: 'roar',
              subscription: { type: 'Annual', expiryDate: 'Dec 24, 2025', status: 'Active', discounts: ['-20% on script printing', 'VIP Networking', 'Unlimited PDF downloads'] },
              favorites: [], uploadedShowIds: [],
            })
            onSuccess(true)
          }
        }
      } else {
        const cleanLoginEmail = email.trim().toLowerCase()
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: cleanLoginEmail, password })
        if (signInError) throw signInError
        track('login', { method: 'email' })
        if (data.user) {
          const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).maybeSingle()
          const isAdmin = cleanLoginEmail === ADMIN_EMAIL
          if (!isAdmin && profile && profile.approval_status && profile.approval_status !== 'approved') {
            await supabase.auth.signOut()
            setError(profile.approval_status === 'declined'
              ? 'Your membership request was not approved. Questions? Write to info@hahahub.art.'
              : 'Your membership request is still being reviewed. You will get an email as soon as you are approved.')
            setLoading(false)
            return
          }
          if (profile?.suspended && !isAdmin) {
            await supabase.auth.signOut()
            setError('Your membership is on hold while we review it. Check your email or write to info@hahahub.art.')
            setLoading(false)
            return
          }
          setCurrentUser({
            id: data.user.id, email: cleanLoginEmail,
            name: profile?.name || cleanLoginEmail.split('@')[0].toUpperCase(),
            role: isAdmin ? 'admin' : 'Producer',
            avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${cleanLoginEmail}`,
            isPaid: profile?.is_paid || isAdmin, isAdmin,
            plan: 'roar',
            is_verified: profile?.is_verified || false,
            is_founding: profile?.is_founding || false,
            member_tier: profile?.member_tier || null,
            subscription: (profile?.is_paid || isAdmin) ? { type: 'Annual', expiryDate: profile?.subscription_expiry || 'Dec 24, 2025', status: 'Active', discounts: ['-20% on script printing', 'VIP Networking', 'Unlimited PDF downloads'] } : undefined,
            favorites: profile?.favorites || [],
            uploadedShowIds: profile?.uploaded_show_ids || [],
          })
          onSuccess(profile?.is_paid || isAdmin)
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication error')
    }
    setLoading(false)
  }

  // PASSWORD RESET SCREENS
  if (isResetMode) return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-brand-black text-black overflow-x-hidden">
      <div className="w-full max-w-md bg-white border-8 border-black p-6 md:p-12 shadow-[12px_12px_0px_#03DAC6]">
        <button onClick={() => setIsResetMode(false)} className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black mb-8 italic">← Back</button>
        <div className="mb-12 flex justify-center"><Logo height={44} /></div>
        <h2 className="text-2xl font-black uppercase mb-8 italic">Set New Password</h2>
        <form onSubmit={handleUpdatePassword} className="space-y-6">
          <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none" placeholder="••••••••" />
          {error && <div className="bg-brand-pink text-white p-4 font-black uppercase text-xs italic">{error}</div>}
          <button type="submit" disabled={loading} className="w-full bg-black text-brand-cyan font-black py-5 uppercase text-lg border-4 border-black shadow-neo-cyan italic">
            {loading ? 'SAVING...' : 'UPDATE PASSWORD'}
          </button>
        </form>
      </div>
    </div>
  )

  if (resetSent) return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-brand-black overflow-x-hidden">
      <div className="w-full max-w-md bg-white border-8 border-black p-6 md:p-12 shadow-neo-cyan text-black">
        <div className="mb-8 flex justify-center"><Logo height={44} /></div>
        <h2 className="text-3xl font-black uppercase italic mb-4 text-brand-cyan">CHECK YOUR EMAIL</h2>
        <p className="font-bold italic text-gray-600 mb-8">We sent a password reset link to <strong>{email}</strong>.</p>
        <button onClick={() => { setResetSent(false); setIsResetMode(false) }} className="w-full bg-black text-brand-cyan font-black py-5 uppercase border-4 border-black shadow-neo-cyan italic">Back to Log In</button>
      </div>
    </div>
  )

  if (requestSent) return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-brand-black overflow-x-hidden">
      <div className="w-full max-w-md bg-white border-8 border-black p-6 md:p-12 shadow-[12px_12px_0px_#FFC80E] text-black">
        <div className="mb-8 flex justify-center"><Logo height={44} /></div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-500 mb-2 italic">Members only</p>
        <h2 className="text-3xl font-black uppercase italic mb-4">Request received.</h2>
        <p className="font-bold italic text-gray-600 mb-4">Every HahaHub member is approved by hand. We usually reply within a few days.</p>
        <p className="font-bold italic text-gray-600 mb-8">Once you are approved, you will get an email at <strong>{email.trim().toLowerCase()}</strong> and can log in with the password you just chose.</p>
        <button onClick={onBack} className="w-full bg-black text-brand-yellow font-black py-5 uppercase border-4 border-black shadow-neo-cyan italic">Back to HahaHub</button>
      </div>
    </div>
  )

  // MAIN LOGIN/REGISTER FORM
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-brand-black text-black overflow-x-hidden">
      <div className="w-full max-w-md bg-white border-8 border-black p-6 md:p-12 shadow-[12px_12px_0px_#FF0266]">
        <button onClick={onBack} className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-black mb-8 italic">← Back</button>
        <div className="mb-12 flex justify-center"><Logo height={44} /></div>

        {adminMode ? (
          <div className="mb-8"><span className="bg-brand-pink text-white px-4 py-1 text-xs font-black uppercase tracking-[0.3em] italic">Admin Access</span></div>
        ) : (
          <div className="flex border-4 border-black mb-8 p-1">
            {[false, true].map((val, i) => (
              <button key={i} onClick={() => setIsNew(val)} className={`flex-1 py-3 text-xs font-black uppercase tracking-widest transition-all ${isNew === val ? 'bg-black text-white' : 'bg-transparent text-black'}`}>
                {i === 0 ? 'LOG IN' : 'REQUEST MEMBERSHIP'}
              </button>
            ))}
          </div>
        )}

        {isNew && (
          <div className="mb-6">
            {fromInviteLink ? (
              <div className="flex items-center gap-3 bg-brand-yellow/20 border-2 border-brand-yellow p-3">
                <span className="text-lg">🎭</span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-600">You're invited</p>
                  <p className="text-xs font-black uppercase">No payment needed. Just create your login.</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 bg-brand-yellow/20 border-2 border-brand-yellow p-3">
                <span className="text-lg">🎭</span>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-600">{inviteCode ? "You're invited" : 'Members only'}</p>
                  <p className="text-xs font-black uppercase">{inviteCode ? 'A member invited you. Fill in the form and choose your password: you are in straight away.' : 'Every request is reviewed by hand. Once approved, you log in with the email and password you set here.'}</p>
                </div>
              </div>
            )}
          </div>
        )}

        <h2 className="text-black text-2xl font-black uppercase mb-8 italic">
          {adminMode ? 'Control Center Access' : isNew ? (fromInviteLink ? 'Create your login.' : 'Request membership.') : 'Welcome back. 🥊'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {isNew && !adminMode && (
            <div>
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Name / Production Company</label>
              <input type="text" autoComplete="name" required value={name} onChange={e => setName(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all" placeholder="E.G. COMEDY STAGE NYC" />
            </div>
          )}
          {isNew && !adminMode && !fromInviteLink && (
            <div>
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Invitation code <span className="normal-case tracking-normal text-gray-400">(if a member invited you)</span></label>
              <input id="invite-code" type="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} value={inviteCode} onChange={e => setInviteCode(e.target.value.toUpperCase())} className={`w-full border-4 border-black px-4 py-4 font-bold tracking-widest outline-none focus:border-brand-cyan transition-all ${inviteCode ? 'bg-brand-yellow/20' : 'bg-gray-100'}`} placeholder="HAHA-XXXX-XXXX" />
              {inviteCode && <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 italic mt-2">With a valid code you are in straight away.</p>}
            </div>
          )}
          {isNew && !adminMode && !fromInviteLink && (
            <>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">You are</label>
                <select required value={role} onChange={e => setRole(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all">
                  <option value="" disabled>Choose…</option>
                  <option>Producer</option>
                  <option>Theatre / venue</option>
                  <option>Agency / rights holder</option>
                  <option>Playwright / creator</option>
                  <option>Festival</option>
                  <option>Other</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Theatre / company</label>
                <input type="text" autoComplete="organization" required value={company} onChange={e => setCompany(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all" placeholder="E.G. TEATER KOMEDIJA" />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Country</label>
                <input type="text" autoComplete="country-name" required value={country} onChange={e => setCountry(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all" placeholder="E.G. SLOVENIA" />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Website or Instagram <span className="normal-case tracking-normal text-gray-400">(optional)</span></label>
                <input type="text" inputMode="url" value={website} onChange={e => setWebsite(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all" placeholder="theatre.com or @theatre" />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Why HahaHub? <span className="normal-case tracking-normal text-gray-400">(optional)</span></label>
                <textarea rows={3} maxLength={600} value={note} onChange={e => setNote(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all resize-none" placeholder="A show you want to license abroad, or the kind of comedy you are looking for." />
              </div>
            </>
          )}
          <div>
            <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Email Address</label>
            <input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-cyan transition-all" placeholder="you@theatre.com" />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-gray-500 italic">Password</label>
            <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-100 border-4 border-black px-4 py-4 font-bold outline-none focus:border-brand-pink transition-all" placeholder="••••••••" />
          </div>

          {error && <div className="bg-brand-pink text-white p-4 font-black uppercase text-xs italic tracking-wider">{error}</div>}

          <button type="submit" disabled={loading} className="w-full bg-black text-brand-yellow font-black py-5 uppercase text-lg border-4 border-black shadow-neo-cyan italic hover:bg-brand-pink transition-all">
            {loading ? 'Tickling...' : adminMode ? 'ENTER HQ' : isNew ? (fromInviteLink ? 'CREATE MY LOGIN →' : 'SEND REQUEST →') : 'LOG IN →'}
          </button>
        </form>

        {!isNew && !adminMode && (
          <button onClick={handleForgotPassword} className="mt-6 w-full text-center text-gray-500 text-xs font-black uppercase tracking-widest hover:text-brand-pink transition-colors italic">
            Forgot password?
          </button>
        )}
      </div>
    </div>
  )
}

export default LoginPage

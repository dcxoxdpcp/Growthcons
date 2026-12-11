import React, { useState } from 'react';
import { Brain, Mail, Lock, User, RefreshCw, Building2, Check } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { PACKS, DEFAULT_PACK_ID } from '../packs/index.js';
import { createOrganization } from './data.js';

const input = 'w-full bg-black border border-slate-800 rounded-2xl px-4 py-3 text-base text-white placeholder:text-slate-600 focus:border-blue-500 outline-none';
const primary = 'w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 p-4 rounded-2xl font-black text-white text-xs tracking-[0.25em] uppercase flex items-center justify-center gap-2';

const AUTH_ERRORS = {
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'Email not confirmed': 'Primero confirma tu correo: revisa tu bandeja de entrada.',
  'User already registered': 'Ya existe una cuenta con ese correo. Inicia sesión.',
};
const authError = (e) => AUTH_ERRORS[e?.message] || e?.message || 'No se pudo completar. Inténtalo de nuevo.';

export function Shell({ children, wide = false }) {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center px-4 py-10">
      <Brain size={44} className="text-blue-500 mb-4 drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
      <h1 className="text-4xl sm:text-5xl font-black tracking-tighter uppercase italic leading-none text-center mb-8">Growth Tutor</h1>
      <div className={`w-full ${wide ? 'max-w-3xl' : 'max-w-md'} bg-slate-900/60 border border-slate-800 rounded-[2rem] p-6 sm:p-8 space-y-5`}>{children}</div>
    </div>
  );
}

export function LoginView() {
  const [mode, setMode] = useState('login'); // login | signup | link
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const redirect = window.location.origin + window.location.pathname;
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: redirect } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: 'Te enviamos un correo para confirmar tu cuenta. Ábrelo y vuelve aquí.' });
      } else {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect } });
        if (error) throw error;
        setMsg({ ok: true, text: 'Te enviamos un enlace de acceso. Ábrelo desde este mismo dispositivo.' });
      }
    } catch (err) {
      setMsg({ ok: false, text: authError(err) });
    } finally {
      setBusy(false);
    }
  };

  const tab = (id, label) => (
    <button type="button" onClick={() => { setMode(id); setMsg(null); }} className={`flex-1 py-2 rounded-full text-[10px] font-black uppercase tracking-widest ${mode === id ? 'bg-blue-600 text-white' : 'text-slate-500'}`}>{label}</button>
  );

  return (
    <Shell>
      <p className="text-sm text-slate-400 text-center">Entrenamiento de ventas con IA para tu equipo comercial.</p>
      <div className="flex p-1 bg-black rounded-full border border-slate-800">{tab('login', 'Entrar')}{tab('signup', 'Crear cuenta')}{tab('link', 'Enlace')}</div>
      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && (
          <label className="block relative"><User size={16} className="absolute left-4 top-4 text-slate-600" />
            <input className={`${input} pl-11`} placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </label>
        )}
        <label className="block relative"><Mail size={16} className="absolute left-4 top-4 text-slate-600" />
          <input className={`${input} pl-11`} type="email" placeholder="Correo de trabajo" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        {mode !== 'link' && (
          <label className="block relative"><Lock size={16} className="absolute left-4 top-4 text-slate-600" />
            <input className={`${input} pl-11`} type="password" placeholder="Contraseña (mín. 8 caracteres)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
          </label>
        )}
        <button className={primary} disabled={busy}>
          {busy && <RefreshCw size={14} className="animate-spin" />}
          {mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Enviarme un enlace'}
        </button>
      </form>
      {msg && <p className={`text-sm ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</p>}
      <p className="text-[11px] text-slate-500 text-center">¿Te invitó tu empresa? Crea tu cuenta con el mismo correo de la invitación y entrarás directo a tu equipo.</p>
    </Shell>
  );
}

/** Primera vez sin empresa: crear una (quien la crea queda como dueño). */
export function CreateOrgView({ user, onCreated, onSignOut }) {
  const [name, setName] = useState('');
  const [fullName, setFullName] = useState(user.user_metadata?.full_name || '');
  const [packId, setPackId] = useState(DEFAULT_PACK_ID);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await createOrganization(name.trim(), packId, fullName.trim());
      await onCreated();
    } catch (err) {
      setError(`No se pudo crear la empresa (${err.message}).`);
      setBusy(false);
    }
  };

  return (
    <Shell wide>
      <div className="space-y-1">
        <h2 className="text-2xl font-black text-white flex items-center gap-2"><Building2 className="text-blue-500" /> Crea el espacio de tu empresa</h2>
        <p className="text-sm text-slate-400">No encontramos invitaciones para {user.email}. Si tu empresa ya usa Growth Tutor, pide al administrador que te invite con este correo.</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <input className={input} placeholder="Nombre de la empresa" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} />
          <input className={input} placeholder="Tu nombre" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Rubro de la empresa</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {PACKS.map((p) => (
            <button type="button" key={p.id} onClick={() => setPackId(p.id)}
              className={`text-left p-4 rounded-2xl border transition-all ${packId === p.id ? 'border-blue-500 bg-blue-500/10' : 'border-slate-800 hover:border-slate-600'}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="font-black text-white"><span className="mr-2">{p.icon}</span>{p.shortName}</p>
                {packId === p.id && <Check size={16} className="text-blue-400 shrink-0" />}
              </div>
              <p className="text-xs text-slate-400 mt-1">{p.tagline}</p>
            </button>
          ))}
        </div>
        <button className={primary} disabled={busy}>{busy && <RefreshCw size={14} className="animate-spin" />} Crear empresa</button>
        {error && <p className="text-sm text-red-400">{error}</p>}
      </form>
      <button onClick={onSignOut} className="w-full text-[10px] text-slate-500 hover:text-white font-black uppercase tracking-widest">Cerrar sesión</button>
    </Shell>
  );
}

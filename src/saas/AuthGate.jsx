import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { setAIOrganization } from '../lib/ai/providers/claudeServer.js';
import { getPack, DEFAULT_PACK_ID } from '../packs/index.js';
import { loadMemberships, acceptInvitations } from './data.js';
import { LoginView, CreateOrgView, Shell } from './AuthViews.jsx';
import Workspace from './Workspace.jsx';

const LAST_ORG_KEY = 'growth-tutor:last-org';
const readLastOrg = () => { try { return localStorage.getItem(LAST_ORG_KEY); } catch { return null; } };
const writeLastOrg = (id) => { try { localStorage.setItem(LAST_ORG_KEY, id); } catch { /* sin almacenamiento */ } };

const Loading = ({ text = 'Cargando...' }) => (
  <Shell><p className="text-slate-400 text-sm flex items-center justify-center gap-2"><RefreshCw size={14} className="animate-spin" /> {text}</p></Shell>
);

/** Versión para empresas: sesión → invitaciones → empresa → espacio de trabajo. */
export default function AuthGate() {
  const [session, setSession] = useState(undefined); // undefined = comprobando
  const [memberships, setMemberships] = useState(null);
  const [orgId, setOrgId] = useState(readLastOrg);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;
  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setError('');
      let list = await loadMemberships(userId);
      // Quien fue invitado entra directo a su empresa al iniciar sesión.
      const accepted = await acceptInvitations(session.user.user_metadata?.full_name);
      if (accepted > 0) list = await loadMemberships(userId);
      setMemberships(list);
    } catch (e) {
      setError(e.message);
    }
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setMemberships(null); load(); }, [load]);

  const signOut = async () => {
    setAIOrganization(null);
    await supabase.auth.signOut();
    setMemberships(null);
  };

  if (session === undefined) return <Loading />;
  if (!session) return <LoginView />;
  if (error) return (
    <Shell>
      <p className="text-red-400 text-sm">No se pudo cargar tu cuenta ({error}).</p>
      <button onClick={load} className="w-full p-3 rounded-full border border-slate-700 text-xs font-black uppercase tracking-widest">Reintentar</button>
      <button onClick={signOut} className="w-full text-[10px] text-slate-500 font-black uppercase tracking-widest">Cerrar sesión</button>
    </Shell>
  );
  if (!memberships) return <Loading text="Cargando tu empresa..." />;
  if (!memberships.length) return <CreateOrgView user={session.user} onCreated={load} onSignOut={signOut} />;

  const membership = memberships.find((m) => m.org_id === orgId) || memberships[0];
  const pack = getPack(membership.organizations.pack_id) || getPack(DEFAULT_PACK_ID);
  setAIOrganization(membership.org_id);

  return (
    <Workspace
      key={membership.org_id}
      user={session.user}
      membership={membership}
      memberships={memberships}
      pack={pack}
      onReload={load}
      onSwitchOrg={(id) => { writeLastOrg(id); setOrgId(id); }}
      onSignOut={signOut}
    />
  );
}

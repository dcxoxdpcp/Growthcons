import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Brain, Home, GraduationCap, Wand2, Users, Building2, Gamepad2, LogOut } from 'lucide-react';
import PackHome from './PackHome.jsx';
import { CompanyProfileView, TeamView } from './AdminViews.jsx';
import { companyContext, buyerContext, profileCompleteness } from './context.js';
import { loadProfile, loadMyProgress, makePracticeStore, saveRoleplay } from './data.js';
import PracticeView from '../features/practice/PracticeView.jsx';
import AnalyzerView from '../features/analyzer/AnalyzerView.jsx';
import ObjectionSimulator from '../game/ObjectionSimulator.jsx';
import { classifyObjection } from '../game/objections.js';
import App from '../App.jsx';

/** Lead para el simulador de objeciones a partir de un ejercicio del rubro. */
function exerciseToLead(pack, ex, context) {
  const b = pack.buyers.find((x) => x.id === ex.buyer) || pack.buyers[0];
  return {
    id: `ex-${ex.id}`,
    icon: pack.icon,
    name: b.role,
    nicheName: `${b.role} · ${b.org}`,
    difficulty: ex.difficulty,
    activePain: b.pains[0],
    persona: `${b.role} de ${b.org}. ${b.description} Te preocupa: ${b.pains.join('; ')}. Valoras: ${b.priorities.join('; ')}. Situación: "${ex.scenario}"`,
    intel: { revenue: 'n/d', employees: 'n/d', tech: 'n/d' },
    brief: { descripcion: ex.scenario, objetivo_del_vendedor: ex.goal, objeciones: b.objections, contexto_vendedor: context },
  };
}

const TABS = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'free', label: 'Práctica libre', icon: GraduationCap },
  { id: 'analyzer', label: 'Analizar negocio', icon: Wand2 },
  { id: 'team', label: 'Equipo', icon: Users, managers: true },
  { id: 'company', label: 'Empresa', icon: Building2, managers: true },
  { id: 'game', label: 'Juego', icon: Gamepad2 },
];

export default function Workspace({ user, membership, pack, memberships, onSwitchOrg, onReload, onSignOut }) {
  const org = membership.organizations;
  const isManager = membership.role === 'owner' || membership.role === 'manager';
  const [tab, setTab] = useState('home');
  const [profile, setProfile] = useState(null);
  const [progress, setProgress] = useState({});
  const [exercise, setExercise] = useState(null);       // ejercicio de práctica abierto
  const [sim, setSim] = useState(null);                  // { lead, objection, exerciseId, back }
  const store = useMemo(() => makePracticeStore(org.id, user.id), [org.id, user.id]);

  const refreshProgress = useCallback(() => loadMyProgress(org.id, user.id).then(setProgress, () => {}), [org.id, user.id]);
  const refreshProfile = useCallback(() => loadProfile(org.id).then(setProfile, () => {}), [org.id]);
  useEffect(() => { refreshProfile(); refreshProgress(); }, [refreshProfile, refreshProgress]);

  const baseContext = profile ? companyContext(org, pack, profile) : '';
  const exerciseContext = (ex) => [baseContext, buyerContext(pack.buyers.find((b) => b.id === ex.buyer))].filter(Boolean).join('\n\n');

  const openExercise = (ex) => {
    if (ex.mode === 'conversacion') {
      setSim({ lead: exerciseToLead(pack, ex, baseContext), objection: { text: ex.clientLine, tipo: classifyObjection(ex.clientLine) }, exerciseId: ex.id, back: 'home' });
    } else {
      setExercise(ex);
    }
    window.scrollTo?.(0, 0);
  };

  const finishSim = ({ won, turns }) => {
    saveRoleplay(org.id, user.id, { exerciseId: sim?.exerciseId, won, turns }).then(refreshProgress, () => {});
  };
  const exitSim = () => { setSim(null); refreshProgress(); };

  const go = (id) => { setTab(id); setExercise(null); setSim(null); refreshProgress(); };
  const firstName = (membership.full_name || user.user_metadata?.full_name || '').split(' ')[0];
  const practiceVisible = !sim;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <Brain size={22} className="text-blue-500 shrink-0" />
          <div className="min-w-0 flex-1">
            {memberships.length > 1 ? (
              <select value={org.id} onChange={(e) => onSwitchOrg(e.target.value)} className="bg-transparent text-white font-black text-sm max-w-full truncate outline-none">
                {memberships.map((m) => <option key={m.org_id} value={m.org_id} className="bg-slate-900">{m.organizations.name}</option>)}
              </select>
            ) : <p className="text-white font-black text-sm truncate">{org.name}</p>}
            <p className="text-[10px] text-slate-500 truncate">{pack.icon} {pack.shortName} · {membership.full_name || user.email}</p>
          </div>
          <button onClick={onSignOut} className="shrink-0 text-slate-500 hover:text-white p-2" title="Cerrar sesión"><LogOut size={18} /></button>
        </div>
        <nav className="max-w-6xl mx-auto px-2 flex gap-1 overflow-x-auto no-scrollbar">
          {TABS.filter((t) => !t.managers || isManager).map((t) => (
            <button key={t.id} onClick={() => go(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-[11px] font-black uppercase tracking-wider border-b-2 ${tab === t.id ? 'border-blue-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`}>
              <t.icon size={14} /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className={tab === 'game' && !sim ? '' : 'px-4 py-8'}>
        {sim && (
          <ObjectionSimulator
            key={sim.lead.id}
            lead={sim.lead}
            initialObjection={sim.objection}
            context="practice"
            onFinish={finishSim}
            onExit={exitSim}
          />
        )}

        <div className={practiceVisible ? '' : 'hidden'}>
          {tab === 'home' && !exercise && (
            <PackHome org={org} pack={pack} progress={progress} firstName={firstName}
              profileCompleteness={profileCompleteness(profile)} canEditProfile={isManager}
              onOpenExercise={openExercise} onEditProfile={() => go('company')} />
          )}
          {tab === 'home' && exercise && (
            <PracticeView key={exercise.id} exercise={exercise} context={exerciseContext(exercise)} store={store} backLabel="Ejercicios"
              onBack={() => { setExercise(null); refreshProgress(); }}
              onConverse={(lead, objection) => setSim({ lead, objection, exerciseId: exercise.id, back: 'home' })} />
          )}
          {tab === 'free' && (
            <PracticeView key="free" context={baseContext} store={store} onBack={() => go('home')}
              onConverse={(lead, objection) => setSim({ lead, objection, back: 'free' })} />
          )}
          {tab === 'analyzer' && (
            <AnalyzerView onBack={() => go('home')}
              onPractice={(lead) => setSim({ lead, objection: null, back: 'analyzer' })}
              onTrainObjections={(lead) => setSim({ lead, objection: null, back: 'analyzer' })} />
          )}
          {tab === 'team' && isManager && <TeamView org={org} me={{ ...membership, user_id: user.id }} pack={pack} />}
          {tab === 'company' && isManager && profile && (
            <CompanyProfileView key={org.id} org={org} pack={pack} profile={profile} userId={user.id}
              isOwner={membership.role === 'owner'} onSaved={async () => { await refreshProfile(); await onReload(); }} />
          )}
          {tab === 'game' && <App />}
        </div>
      </main>
    </div>
  );
}

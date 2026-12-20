import React from 'react';
import { MessageSquare, Swords, ChevronRight, Building2, CheckCircle2 } from 'lucide-react';
import { MOMENTS, CHANNELS, levelFromScore, PASS_SCORE } from '../features/practice/practice.js';
import { FRAMEWORKS } from '../game/constants.js';

const DIFF_TONE = { Baja: 'text-green-400', Media: 'text-amber-400', Alta: 'text-orange-400', Experto: 'text-red-400' };
const momentLabel = (id) => MOMENTS.find((m) => m.id === id)?.label || id;
const channelLabel = (id) => CHANNELS.find((c) => c.id === id)?.label || id;
const fwName = (id) => FRAMEWORKS.find((f) => f.id === id)?.name || id;
// Aprobado: nivel "Sólida" o más en práctica, o al menos una conversación ganada.
const isPassed = (p) => !!p && (p.best >= PASS_SCORE || p.wins > 0);

function ExerciseCard({ ex, buyer, progress, onOpen }) {
  const done = isPassed(progress);
  const convo = ex.mode === 'conversacion';
  return (
    <button onClick={() => onOpen(ex)} className="text-left w-full p-5 rounded-[1.5rem] bg-black/40 border border-slate-800 hover:border-blue-500 transition-all space-y-3 group">
      <div className="flex items-start justify-between gap-3">
        <p className="font-black text-white leading-snug">{ex.title}</p>
        {progress ? (
          <span className={`shrink-0 inline-flex items-center gap-1 text-xs font-black ${done ? 'text-green-400' : 'text-amber-400'}`}>
            {done && <CheckCircle2 size={14} />} {levelFromScore(progress.best).label}
          </span>
        ) : <ChevronRight size={18} className="shrink-0 text-slate-600 group-hover:text-blue-400" />}
      </div>
      <p className="text-xs text-slate-400">{buyer?.role}{buyer?.org ? ` · ${buyer.org}` : ''}</p>
      <div className="flex flex-wrap gap-1.5 text-[10px] font-black uppercase tracking-wider">
        <span className={`px-2 py-0.5 rounded-full ${convo ? 'bg-amber-500/10 text-amber-400' : 'bg-blue-500/10 text-blue-400'} inline-flex items-center gap-1`}>
          {convo ? <><Swords size={10} /> Conversación</> : <><MessageSquare size={10} /> {momentLabel(ex.moment)}</>}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{channelLabel(ex.channel)}</span>
        <span className={`px-2 py-0.5 rounded-full bg-slate-800 ${DIFF_TONE[ex.difficulty] || 'text-slate-300'}`}>{ex.difficulty}</span>
        {ex.frameworks?.slice(0, 2).map((f) => <span key={f} className="px-2 py-0.5 rounded-full bg-slate-900 text-slate-500">{fwName(f)}</span>)}
      </div>
      {progress && <p className="text-[10px] text-slate-500">{progress.attempts ? `${progress.attempts} práctica(s)` : ''}{progress.plays ? `${progress.attempts ? ' · ' : ''}${progress.wins}/${progress.plays} conversaciones ganadas` : ''}</p>}
    </button>
  );
}

/** Inicio dinámico: se arma con el paquete del rubro de la empresa. */
export default function PackHome({ org, pack, progress, profileCompleteness, canEditProfile, onOpenExercise, onEditProfile, firstName }) {
  const all = pack.modules.flatMap((m) => m.exercises);
  const passed = all.filter((e) => isPassed(progress[e.id])).length;
  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="space-y-3">
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-blue-500">{pack.icon} {pack.shortName}</p>
        <h2 className="text-3xl sm:text-4xl font-black tracking-tighter text-white">Hola{firstName ? `, ${firstName}` : ''}. ¿Qué entrenamos hoy?</h2>
        <p className="text-sm text-slate-400 max-w-2xl">{pack.tagline}</p>
        <div className="flex items-center gap-3 max-w-md">
          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-green-500 transition-all" style={{ width: `${all.length ? (passed / all.length) * 100 : 0}%` }} /></div>
          <span className="text-xs text-slate-400 font-bold">{passed}/{all.length} ejercicios aprobados</span>
        </div>
      </div>

      {profileCompleteness < 0.6 && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="text-sm text-amber-200"><Building2 size={16} className="inline mr-2" />
            {canEditProfile
              ? 'Completa el perfil de la empresa (productos, precios, casos): el tutor lo usa para que los ejemplos hablen de lo que ustedes venden.'
              : 'El perfil de la empresa está incompleto; los ejemplos del tutor serán más genéricos hasta que el administrador lo complete.'}
          </p>
          {canEditProfile && <button onClick={onEditProfile} className="shrink-0 px-4 py-2 rounded-full bg-amber-500 text-black text-[10px] font-black uppercase tracking-widest">Completar perfil</button>}
        </div>
      )}

      {pack.modules.map((m, i) => (
        <section key={m.id} className="space-y-4">
          <div>
            <h3 className="text-lg font-black text-white"><span className="text-blue-500 mr-2">{i + 1}.</span>{m.title}</h3>
            <p className="text-sm text-slate-500">{m.description}</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {m.exercises.map((ex) => (
              <ExerciseCard key={ex.id} ex={ex} buyer={pack.buyers.find((b) => b.id === ex.buyer)} progress={progress[ex.id]} onOpen={onOpenExercise} />
            ))}
          </div>
        </section>
      ))}
      <p className="text-[11px] text-slate-600">Empresa: {org.name}</p>
    </div>
  );
}

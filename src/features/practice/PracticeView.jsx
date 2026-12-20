import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronRight, Sparkles, RefreshCw, Copy, Check, History, Trash2, FlaskConical, Wand2, Mic, Square,
  GraduationCap, ChevronDown, Repeat, MessagesSquare, Plus, Target, AlertCircle, TrendingUp, TrendingDown,
} from 'lucide-react';
import {
  MOMENTS, CHANNELS, EXAMPLE_SCENARIOS, criteriaFor, levelFromScore, LEVELS,
  generateClientLine, evaluatePractice, recommend, exampleWith, practiceToLead, practiceObjection,
} from './practice.js';
import { localPracticeStore, bestScore, progressSummary } from './history.js';
import { copyToClipboard } from '../analyzer/exportMarkdown.js';
import { FRAMEWORKS } from '../../game/constants.js';
import { providerLabel, DEFAULT_MODE, isAIAvailable } from '../../lib/ai/index.js';
import { getDictation } from '../../lib/dictation.js';

const TONES = {
  green: 'bg-green-500/10 text-green-400 border-green-500/30',
  blue: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  orange: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
  red: 'bg-red-500/10 text-red-400 border-red-500/30',
  slate: 'bg-slate-800 text-slate-300 border-slate-700',
};
const BAR = { green: 'bg-green-500', blue: 'bg-blue-500', amber: 'bg-amber-500', orange: 'bg-orange-500', red: 'bg-red-500' };
const Pill = ({ children, tone = 'slate' }) => (
  <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${TONES[tone]}`}>{children}</span>
);
const fwName = (id) => FRAMEWORKS.find((f) => f.id === id)?.name || id;
const barTone = (ratio) => (ratio >= 0.8 ? 'green' : ratio >= 0.55 ? 'amber' : 'red');
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => { if (await copyToClipboard(text)) { setDone(true); setTimeout(() => setDone(false), 1500); } }}
      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white hover:border-blue-500"
    >
      {done ? <Check size={12} className="text-green-400" /> : <Copy size={12} />} {done ? 'Copiado' : 'Copiar'}
    </button>
  );
}

/** Botón de dictado: solo aparece si la página puede usar el micrófono a través de claude.ai. */
function MicButton({ onText }) {
  const [dict, setDict] = useState(null);
  const [state, setState] = useState('idle');
  const [partial, setPartial] = useState('');
  const [msg, setMsg] = useState('');
  const mine = useRef(false);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => {
    let alive = true;
    const subs = [];
    getDictation().then((d) => {
      if (!alive || !d) return;
      setDict(d);
      subs.push(d.onFinal(({ text }) => { if (mine.current && text) onTextRef.current(text); }));
      subs.push(d.onPartial(({ text }) => { if (mine.current) setPartial(text); }));
      subs.push(d.onState(({ state: s, reason }) => {
        if (!mine.current) return;
        setState(s);
        if (s === 'idle') {
          mine.current = false;
          setPartial('');
          if (reason === 'unavailable') setDict(null);
          if (reason === 'not_granted') setMsg('Sin permiso para el micrófono.');
        }
      }));
    });
    return () => { alive = false; subs.forEach((u) => u()); };
  }, []);

  if (!dict) return null;
  const listening = state !== 'idle';
  const toggle = () => {
    if (listening) { dict.stop().catch(() => {}); return; }
    setMsg('');
    mine.current = true;
    dict.start().catch((e) => {
      mine.current = false;
      setState('idle');
      if (e?.code === 'unavailable') setDict(null);
      else if (e?.code === 'not_granted') setMsg('Sin permiso para el micrófono.');
      else if (e?.code !== 'stopped' && e?.code !== 'dismissed') setMsg('No se pudo iniciar el dictado.');
    });
  };
  return (
    <div className="flex items-center gap-2 min-w-0">
      <button
        type="button"
        onClick={toggle}
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest ${listening ? 'border-red-500 text-red-400 bg-red-500/10 animate-pulse' : 'border-slate-700 text-slate-400 hover:text-white'}`}
        title="Dictar por voz"
      >
        {listening ? <><Square size={12} /> Detener</> : <><Mic size={12} /> Dictar</>}
      </button>
      {(partial || msg) && <span className="text-[11px] text-slate-500 italic truncate">{partial || msg}</span>}
    </div>
  );
}

const appendText = (setter) => (text) => setter((prev) => (prev ? prev + text : text.trimStart()));

function Section({ n, title, children, right }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400"><span className="text-blue-500">{n}.</span> {title}</p>
        {right}
      </div>
      {children}
    </div>
  );
}

// Escalera de 5 niveles con el actual resaltado.
function LevelLadder({ index }) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-5 gap-1">
        {LEVELS.map((l, i) => <div key={l.label} className={`h-2 rounded-full ${i <= index ? BAR[LEVELS[index].tone] : 'bg-slate-800'} ${i === index ? 'ring-2 ring-white/30' : ''}`} />)}
      </div>
      <div className="grid grid-cols-5 gap-1 text-[8px] sm:text-[9px] uppercase font-black tracking-wider text-center leading-tight">
        {LEVELS.map((l, i) => <span key={l.label} className={i === index ? 'text-white' : 'text-slate-600'}>{l.label}</span>)}
      </div>
    </div>
  );
}

function levelChange(curr, prev) {
  if (!prev) return null;
  const a = levelFromScore(prev.evaluation.score), b = levelFromScore(curr.evaluation.score);
  if (b.index > a.index) return { up: true, text: `Subiste de ${a.label} a ${b.label}` };
  if (b.index < a.index) return { up: false, text: `Bajaste de ${a.label} a ${b.label}` };
  return { up: null, text: `Mismo nivel que el intento anterior` };
}

function ScoreCard({ attempt, previous }) {
  const e = attempt.evaluation;
  const lvl = levelFromScore(e.score);
  const change = levelChange(attempt, previous);
  return (
    <div className={`p-6 rounded-[2rem] border ${TONES[lvl.tone]} space-y-4`}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Tu nivel</p>
          {e.origin === 'demo' && <Pill tone="amber">demo</Pill>}
        </div>
        <p className="text-4xl font-black text-white leading-none tracking-tight">{lvl.label}</p>
        {change && (
          <p className={`inline-flex items-center gap-1 text-xs font-black ${change.up ? 'text-green-400' : change.up === false ? 'text-red-400' : 'text-slate-400'}`}>
            {change.up ? <TrendingUp size={14} /> : change.up === false ? <TrendingDown size={14} /> : null} {change.text}
          </p>
        )}
      </div>
      <LevelLadder index={lvl.index} />
      <p className="text-slate-100 text-sm leading-relaxed">{e.veredicto}</p>
      <p className="text-[11px] text-slate-500">
        Puntaje de referencia: <b className="text-slate-300">{e.score}/100</b> (rango del nivel: {lvl.min}–{lvl.max}). La cifra exacta puede variar unos puntos si se evalúa de nuevo la misma respuesta; el nivel es lo que cuenta.
      </p>
      {e.error && <p className="text-[11px] text-amber-400/80 flex gap-2"><AlertCircle size={14} className="shrink-0" /> La IA no respondió ({e.error}); se usó la evaluación local.</p>}
    </div>
  );
}

function Comparison({ attempts, moment }) {
  const labels = Object.fromEntries(criteriaFor(moment).map((c) => [c.id, c.label]));
  const prev = attempts[attempts.length - 2].evaluation.criterios;
  const curr = attempts[attempts.length - 1].evaluation.criterios;
  return (
    <div className="bg-black/40 border border-slate-800 rounded-[2rem] p-5 space-y-3">
      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-purple-400">Evolución de tus intentos</p>
      <div className="flex flex-wrap gap-2">
        {attempts.map((a, i) => <Pill key={i} tone={levelFromScore(a.evaluation.score).tone}>Intento {i + 1}: {levelFromScore(a.evaluation.score).label} · {a.evaluation.score}</Pill>)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs">
        {curr.map((c) => {
          const before = prev.find((p) => p.id === c.id)?.puntos ?? 0;
          const d = c.puntos - before;
          return (
            <div key={c.id} className="flex justify-between gap-2">
              <span className="text-slate-400 truncate">{labels[c.id] || c.id}</span>
              <span className={`whitespace-nowrap ${d > 0 ? 'text-green-400 font-bold' : d < 0 ? 'text-red-400 font-bold' : 'text-slate-600'}`}>{before} → {c.puntos}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ExampleCard({ ex, recommended, why }) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-[1.5rem] p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap gap-2 items-center">
          <Pill tone="blue">{fwName(ex.framework)}</Pill>
          {recommended && <Pill tone="green">Recomendada</Pill>}
          {ex.origin === 'demo' && <Pill tone="amber">plantilla demo</Pill>}
        </div>
        <CopyButton text={ex.texto} />
      </div>
      <p className="whitespace-pre-wrap text-slate-100 text-sm leading-relaxed border-l-2 border-blue-500/50 pl-4">{ex.texto}</p>
      {ex.partes?.length > 0 && ex.origin !== 'demo' && (
        <div className="space-y-1.5">
          {ex.partes.map((p, i) => (
            <p key={i} className="text-xs text-slate-400"><span className="text-blue-400 font-black uppercase tracking-wider text-[10px]">{p.paso}:</span> {p.texto}</p>
          ))}
        </div>
      )}
      {(ex.por_que_funciona || why) && <p className="text-xs text-slate-500"><b className="text-slate-300">Por qué funciona:</b> {ex.por_que_funciona || why}</p>}
      {ex.error && <p className="text-[11px] text-amber-400/80">La IA no respondió ({ex.error}); se muestra la plantilla.</p>}
    </div>
  );
}

function TutorPanel({ attempt, moment, elapsed, onExtra, extraLoading }) {
  const e = attempt.evaluation;
  const rec = attempt.recommendation;
  const labels = Object.fromEntries(criteriaFor(moment).map((c) => [c.id, c.label]));
  const shown = new Set([...(rec?.ejemplos || []).map((x) => x.framework), ...Object.keys(attempt.extra || {})]);
  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-500">
      <div className="bg-black/40 border border-slate-800 rounded-[2rem] p-5 space-y-3">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-400">Evaluación por criterio</p>
        {e.criterios.map((c) => (
          <div key={c.id} className="space-y-1">
            <div className="flex justify-between text-xs"><span className="text-white font-bold">{labels[c.id] || c.id}</span><span className="text-slate-400 font-black">{c.puntos}/{c.max}</span></div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden"><div className={`h-full ${BAR[barTone(c.puntos / c.max)]}`} style={{ width: `${(c.puntos / c.max) * 100}%` }} /></div>
            <p className="text-[11px] text-slate-500">{c.justificacion}</p>
          </div>
        ))}
      </div>

      {(e.fortalezas?.length > 0 || e.mejoras?.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-4">
          {e.fortalezas?.length > 0 && (
            <div className="bg-green-500/5 border border-green-500/20 rounded-[1.5rem] p-4 space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-green-400">Lo que hiciste bien</p>
              {e.fortalezas.map((x, i) => <p key={i} className="text-sm text-slate-300">› {x}</p>)}
            </div>
          )}
          {e.mejoras?.length > 0 && (
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-[1.5rem] p-4 space-y-2">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-400">Qué mejorar</p>
              {e.mejoras.map((x, i) => <p key={i} className="text-sm text-slate-300">› {x}</p>)}
            </div>
          )}
        </div>
      )}

      {e.frases?.length > 0 && (
        <div className="bg-black/40 border border-slate-800 rounded-[2rem] p-5 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Tus frases, una por una</p>
          {e.frases.map((f, i) => (
            <div key={i} className={`border-l-2 pl-3 ${f.tipo === 'fuerte' ? 'border-green-500' : 'border-red-500'}`}>
              <p className="text-sm italic text-white">“{f.cita}”</p>
              <p className="text-xs text-slate-400">{f.tipo === 'fuerte' ? '✓' : '✗'} {f.comentario}</p>
            </div>
          ))}
        </div>
      )}

      {e.cambio_vs_anterior && <p className="text-sm text-purple-300 bg-purple-500/5 border border-purple-500/20 rounded-[1.5rem] p-4"><b>Respecto al intento anterior:</b> {e.cambio_vs_anterior}</p>}

      <div className="bg-blue-500/5 border border-blue-500/20 rounded-[2rem] p-5 space-y-4">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-400 flex items-center gap-2"><GraduationCap size={14} /> Comentario del tutor</p>
        {!rec ? (
          <p className="text-sm text-slate-400 flex items-center gap-2"><RefreshCw size={14} className="animate-spin" /> El tutor está escribiendo su recomendación y las respuestas de ejemplo... {elapsed}s</p>
        ) : (
          <>
            <p className="text-sm text-slate-200 leading-relaxed">{rec.comentario}</p>
            {rec.enfoque && <p className="text-sm text-white"><Target size={14} className="inline text-blue-400 mr-1" /> <b>Idea central:</b> {rec.enfoque}</p>}
            {rec.error && <p className="text-[11px] text-amber-400/80">La IA no respondió ({rec.error}); se muestran plantillas.</p>}
          </>
        )}
      </div>

      {rec && (
        <div className="space-y-4">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Respuestas de ejemplo</p>
          {rec.ejemplos.map((ex) => <ExampleCard key={ex.framework} ex={ex} recommended />)}
          {Object.values(attempt.extra || {}).map((ex) => <ExampleCard key={ex.framework} ex={ex} />)}
          <div className="space-y-2">
            <p className="text-[11px] text-slate-500">Ver la respuesta con otra metodología:</p>
            <div className="flex flex-wrap gap-2">
              {FRAMEWORKS.filter((f) => !shown.has(f.id)).map((f) => (
                <button
                  key={f.id}
                  onClick={() => onExtra(f.id)}
                  disabled={!!extraLoading}
                  title={f.desc}
                  className="px-3 py-1.5 rounded-full border border-slate-700 text-[11px] font-bold text-slate-300 hover:border-blue-500 hover:text-white disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  {extraLoading === f.id ? <RefreshCw size={12} className="animate-spin" /> : <Plus size={12} />} {f.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HistoryPanel({ list, onOpen, onDelete }) {
  const p = progressSummary(list);
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-[2rem] p-5 space-y-4">
      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Tu progreso</p>
      {p.total === 0 ? (
        <p className="text-sm text-slate-500">Aún no hay escenarios evaluados.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {p.byMoment.map((m) => (
              <div key={m.id} className="bg-black/40 rounded-2xl p-3">
                <p className="text-[9px] uppercase font-black tracking-widest text-slate-500">{m.label}</p>
                <p className="text-white font-black text-sm leading-tight">{m.avg == null ? '—' : levelFromScore(m.avg).label}</p>
                {m.avg != null && <p className="text-[10px] text-slate-500">promedio {m.avg}/100</p>}
                <p className="text-[10px] text-slate-600">{m.count} escenario(s)</p>
              </div>
            ))}
          </div>
          {p.weakest && <p className="text-sm text-amber-300">Tu criterio más débil: <b>{p.weakest.label}</b> ({p.weakest.pct}% de los puntos posibles).</p>}
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {list.map((s) => (
              <div key={s.id} className="flex items-center gap-3 bg-black/40 rounded-2xl p-3">
                <button onClick={() => onOpen(s)} className="flex-1 min-w-0 text-left">
                  <p className="text-sm text-white truncate">{s.scenario}</p>
                  <p className="text-[10px] text-slate-500">{MOMENTS.find((m) => m.id === s.moment)?.label} · {s.attempts.length} intento(s) · mejor: {levelFromScore(bestScore(s)).label} ({bestScore(s)})</p>
                </button>
                <button onClick={() => onDelete(s.id)} className="text-slate-600 hover:text-red-400 p-2" title="Borrar"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Entrenamiento libre.
 * Props: onBack(), onConverse(lead, objection) abre el simulador de objeciones con este escenario.
 */
export default function PracticeView({ onBack, onConverse, exercise = null, context = '', store = localPracticeStore, backLabel = 'Volver' }) {
  const [mode, setMode] = useState(DEFAULT_MODE);
  const [aiAvailable, setAiAvailable] = useState(true);
  const [scenario, setScenario] = useState(exercise?.scenario || '');
  const [moment, setMoment] = useState(exercise?.moment || 'primer_contacto');
  const [channel, setChannel] = useState(exercise?.channel || 'presencial');
  const [clientLine, setClientLine] = useState(exercise?.clientLine || '');
  const [saveError, setSaveError] = useState('');
  const [reply, setReply] = useState('');
  const [session, setSession] = useState(null);
  const [phase, setPhase] = useState('edit'); // edit | result
  const [evaluating, setEvaluating] = useState(false);
  // Contador: con un reintento puede haber dos recomendaciones en camino a la vez.
  const [recPending, setRecPending] = useState(0);
  const recLoading = recPending > 0;
  const [clientLoading, setClientLoading] = useState(false);
  const [clientError, setClientError] = useState('');
  const [extraLoading, setExtraLoading] = useState(null);
  const [showTutor, setShowTutor] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const [elapsed, setElapsed] = useState(0);
  const sessionRef = useRef(null);
  const topRef = useRef(null);

  useEffect(() => {
    isAIAvailable().then((ok) => { setAiAvailable(ok); if (!ok) setMode('demo'); });
  }, []);
  useEffect(() => {
    let alive = true;
    store.load().then((list) => { if (alive) setHistory(list); }, (e) => setSaveError(`No se pudo cargar tu historial (${e.message}).`));
    return () => { alive = false; };
  }, [store]);

  // Entrada común para evaluar, recomendar y generar ejemplos.
  const inputOf = (s, replyText) => ({
    scenario: s.scenario, moment: s.moment, channel: s.channel, clientLine: s.clientLine,
    goal: s.goal, frameworks: s.frameworks, context, reply: replyText,
  });

  const busy = evaluating || recLoading;
  useEffect(() => {
    if (!busy) return undefined;
    setElapsed(0);
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const commit = (next) => {
    sessionRef.current = next;
    setSession(next);
    if (next.attempts.length) {
      setHistory((list) => [next, ...list.filter((s) => s.id !== next.id)]);
      store.upsert(next).then(() => setSaveError(''), (e) => setSaveError(`No se pudo guardar en tu historial (${e.message}).`));
    }
  };
  const updateAttempt = (sessionId, index, patch) => {
    const cur = sessionRef.current;
    if (cur?.id !== sessionId || !cur.attempts[index]) return; // el usuario ya cambió de escenario
    const attempts = cur.attempts.map((a, i) => (i === index ? { ...a, ...patch(a) } : a));
    commit({ ...cur, attempts });
  };

  const locked = !!session?.attempts.length; // el escenario no cambia entre reintentos
  const momentInfo = MOMENTS.find((m) => m.id === moment);
  const needsClient = moment === 'objecion' && !clientLine.trim();
  const canSubmit = scenario.trim().length >= 15 && reply.trim().length >= 5 && !needsClient && !evaluating;

  const proposeClientLine = async () => {
    if (scenario.trim().length < 15 || clientLoading) return;
    setClientLoading(true);
    setClientError('');
    try {
      setClientLine(await generateClientLine({ scenario, moment, channel, mode }));
    } catch (e) {
      setClientError(`No se pudo generar (${e.message}). Escríbelo tú o usa el modo demo.`);
    } finally {
      setClientLoading(false);
    }
  };

  const submit = async () => {
    if (!canSubmit) return;
    const base = locked
      ? sessionRef.current
      : {
        id: newId(), date: new Date().toISOString(), scenario: scenario.trim(), moment, channel, clientLine: clientLine.trim(), attempts: [],
        // Si nació de un ejercicio del rubro y el usuario no cambió el escenario, se guarda el vínculo.
        ...(exercise && scenario.trim() === exercise.scenario ? { exerciseId: exercise.id, goal: exercise.goal, frameworks: exercise.frameworks } : {}),
      };
    const input = inputOf(base, reply.trim());
    const previous = base.attempts[base.attempts.length - 1];
    sessionRef.current = base;
    setSession(base);
    setEvaluating(true);
    setRecPending((n) => n + 1);
    setShowTutor(false);

    // Las dos llamadas corren en paralelo: la nota aparece en cuanto llega la evaluación.
    const recPromise = recommend(input, { mode });
    const evaluation = await evaluatePractice(input, { mode, previous });
    const index = base.attempts.length;
    commit({ ...base, attempts: [...base.attempts, { reply: input.reply, date: new Date().toISOString(), evaluation, recommendation: null, extra: {} }] });
    setEvaluating(false);
    setPhase('result');
    topRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    const recommendation = await recPromise;
    updateAttempt(base.id, index, () => ({ recommendation }));
    setRecPending((n) => n - 1);
  };

  const addExample = async (frameworkId) => {
    const cur = sessionRef.current;
    if (!cur || extraLoading) return;
    const index = cur.attempts.length - 1;
    const a = cur.attempts[index];
    setExtraLoading(frameworkId);
    const ex = await exampleWith(frameworkId, inputOf(cur, a.reply), { mode });
    updateAttempt(cur.id, index, (att) => ({ extra: { ...(att.extra || {}), [frameworkId]: ex } }));
    setExtraLoading(null);
  };

  const retry = () => {
    setReply(session.attempts[session.attempts.length - 1].reply);
    setPhase('edit');
    setShowTutor(false);
  };

  const reset = () => {
    sessionRef.current = null;
    setSession(null);
    setPhase('edit');
    setReply('');
    setClientLine(exercise?.clientLine || '');
    setScenario(exercise?.scenario || '');
    setShowTutor(false);
  };

  const openFromHistory = (s) => {
    const fixed = { ...s, attempts: s.attempts.map((a) => ({ ...a, recommendation: a.recommendation || null, extra: a.extra || {} })) };
    sessionRef.current = fixed;
    setSession(fixed);
    setScenario(s.scenario);
    setMoment(s.moment);
    setChannel(s.channel);
    setClientLine(s.clientLine || '');
    setReply('');
    setPhase('result');
    setShowTutor(false);
    setShowHistory(false);
  };

  const applyExample = (ex) => {
    reset();
    setScenario(ex.scenario);
    setMoment(ex.moment);
    setChannel(ex.channel);
    setClientLine(ex.clientLine || '');
  };

  const attempt = session?.attempts[session.attempts.length - 1];
  const previousAttempt = session?.attempts.length > 1 ? session.attempts[session.attempts.length - 2] : null;
  // Un intento abierto desde el historial puede no tener recomendación (se cerró la página antes de que llegara).
  const recMissing = attempt && !attempt.recommendation && !recLoading;

  const regenerateRec = async () => {
    const cur = sessionRef.current;
    const index = cur.attempts.length - 1;
    setRecPending((n) => n + 1);
    const recommendation = await recommend(inputOf(cur, cur.attempts[index].reply), { mode });
    updateAttempt(cur.id, index, () => ({ recommendation }));
    setRecPending((n) => n - 1);
  };

  const field = 'w-full bg-black border border-slate-800 rounded-[1.5rem] p-4 text-base text-white placeholder:text-slate-700 focus:border-blue-500 outline-none resize-none';
  const chip = (active) => `px-3 py-2 rounded-full border text-[11px] font-black uppercase tracking-wider transition-all ${active ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-700 text-slate-400 hover:text-white'}`;

  return (
    <div ref={topRef} className="max-w-3xl mx-auto space-y-8 animate-in slide-in-from-bottom duration-700 text-slate-200">
      <div className="flex justify-between items-center gap-3">
        <button onClick={onBack} className="text-slate-600 hover:text-white font-black text-[10px] uppercase tracking-[0.4em] flex items-center gap-3">
          <ChevronRight className="rotate-180" size={20} /> {backLabel}
        </button>
        <button onClick={() => setShowHistory((v) => !v)} disabled={evaluating} className={`px-4 py-2 rounded-full border text-[10px] font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-30 ${showHistory ? 'border-blue-500 text-white' : 'border-slate-700 text-slate-400'}`}>
          <History size={14} /> Historial {history.length > 0 && `(${history.length})`}
        </button>
      </div>

      <div className="space-y-2">
        <h2 className="text-4xl font-black uppercase italic tracking-tighter text-white flex items-center gap-3"><GraduationCap className="text-blue-500" size={34} /> {exercise ? exercise.title : 'Entrenamiento libre'}</h2>
        {exercise ? (
          <p className="text-sm text-blue-200 bg-blue-500/5 border border-blue-500/20 rounded-2xl p-3"><Target size={14} className="inline mr-1 text-blue-400" /> <b>Objetivo:</b> {exercise.goal}</p>
        ) : (
          <p className="text-sm text-slate-400">Describe cualquier situación de venta, escribe lo que responderías y el tutor te califica. Después abre su recomendación para ver respuestas de ejemplo con distintas metodologías.</p>
        )}
        {context && <p className="text-[11px] text-slate-500">El tutor usa el perfil de tu empresa para evaluar y para escribir los ejemplos.</p>}
        {saveError && <p className="text-[11px] text-red-400">{saveError}</p>}
      </div>

      {showHistory && <HistoryPanel list={history} onOpen={openFromHistory} onDelete={(id) => { setHistory((l) => l.filter((s) => s.id !== id)); store.remove(id).catch(() => {}); }} />}

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex p-1 rounded-full bg-slate-900 border border-slate-800 text-[10px] font-black uppercase tracking-widest">
          <button onClick={() => setMode('ia')} disabled={!aiAvailable || busy} className={`px-4 py-1.5 rounded-full flex items-center gap-1.5 disabled:opacity-30 ${mode === 'ia' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}><Sparkles size={12} /> {providerLabel()}</button>
          <button onClick={() => setMode('demo')} disabled={busy} className={`px-4 py-1.5 rounded-full flex items-center gap-1.5 ${mode === 'demo' ? 'bg-amber-500 text-black' : 'text-slate-500'}`}><FlaskConical size={12} /> Demo</button>
        </div>
        {!aiAvailable && <p className="text-[11px] text-amber-400/80">La IA no está disponible aquí; se usa la evaluación local.</p>}
      </div>

      {/* ---------- Escenario ---------- */}
      {locked ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-[2rem] p-5 space-y-2">
          <div className="flex flex-wrap gap-2"><Pill tone="blue">{MOMENTS.find((m) => m.id === session.moment)?.label}</Pill><Pill>{CHANNELS.find((c) => c.id === session.channel)?.label}</Pill></div>
          <p className="text-sm text-white">{session.scenario}</p>
          {session.clientLine && <p className="text-sm italic text-amber-300">Cliente: “{session.clientLine}”</p>}
        </div>
      ) : (
        <div className="space-y-6">
          <Section n="1" title="Escenario" right={<MicButton onText={appendText(setScenario)} />}>
            <textarea value={scenario} onChange={(e) => setScenario(e.target.value)} rows={3} className={field}
              placeholder="Quién vende qué y a quién. Ej.: Asesor de soldadura industrial especializada visita al encargado de mantenimiento de una planta de alimentos." />
            {!scenario && !exercise && (
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_SCENARIOS.map((ex, i) => (
                  <button key={i} onClick={() => applyExample(ex)} className="text-left text-[11px] px-3 py-2 rounded-2xl border border-slate-800 text-slate-400 hover:border-blue-500 hover:text-white max-w-full">
                    {ex.scenario.length > 70 ? `${ex.scenario.slice(0, 70)}…` : ex.scenario}
                  </button>
                ))}
              </div>
            )}
          </Section>

          <Section n="2" title="Momento y canal">
            <div className="flex flex-wrap gap-2">{MOMENTS.map((m) => <button key={m.id} onClick={() => setMoment(m.id)} className={chip(moment === m.id)}>{m.label}</button>)}</div>
            <p className="text-[11px] text-slate-500">{momentInfo.hint}</p>
            <div className="flex flex-wrap gap-2">{CHANNELS.map((c) => <button key={c.id} onClick={() => setChannel(c.id)} className={chip(channel === c.id)}>{c.label}</button>)}</div>
          </Section>

          <Section n="3" title={momentInfo.clientLabel}>
            <textarea value={clientLine} onChange={(e) => setClientLine(e.target.value)} rows={2} className={field}
              placeholder={moment === 'objecion' ? 'Ej.: Ya tenemos una recepcionista que contesta WhatsApp.' : 'Déjalo vacío o pide que el tutor lo proponga.'} />
            <button onClick={proposeClientLine} disabled={scenario.trim().length < 15 || clientLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-amber-500/40 text-amber-400 text-[10px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-black disabled:opacity-30">
              {clientLoading ? <RefreshCw size={12} className="animate-spin" /> : <Wand2 size={12} />} Que el tutor lo proponga
            </button>
            {clientError && <p className="text-[11px] text-red-400">{clientError}</p>}
          </Section>
        </div>
      )}

      {/* ---------- Respuesta ---------- */}
      {phase === 'edit' && (
        <div className="space-y-4">
          <Section n={locked ? '↻' : '4'} title={locked ? `Intento ${session.attempts.length + 1}: mejora tu respuesta` : 'Tu respuesta'} right={<MicButton onText={appendText(setReply)} />}>
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={6} className={`${field} h-44`}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') submit(); }}
              placeholder="Escribe exactamente lo que le dirías o enviarías al cliente..." />
          </Section>
          {needsClient && <p className="text-[11px] text-amber-400/80">Para practicar una objeción, escribe lo que dice el cliente o pide que el tutor la proponga.</p>}
          {mode === 'ia' && <p className="text-[11px] text-blue-300/80">Se evalúa con {providerLabel()}. La primera vez se te pedirá permiso. La nota tarda unos 20-60 s; los ejemplos del tutor llegan poco después.</p>}
          <button onClick={submit} disabled={!canSubmit} className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-30 p-5 rounded-[2rem] font-black text-white flex items-center justify-center gap-3 text-xs tracking-[0.3em] uppercase">
            {evaluating ? <><RefreshCw className="animate-spin" size={18} /> Evaluando... {elapsed}s</> : <><Sparkles size={18} /> Evaluar mi respuesta {mode === 'demo' && '(demo)'}</>}
          </button>
          {locked && !evaluating && <button onClick={() => setPhase('result')} className="w-full text-[10px] text-slate-500 hover:text-white font-black uppercase tracking-widest">Cancelar reintento</button>}
        </div>
      )}

      {/* ---------- Resultado ---------- */}
      {phase === 'result' && attempt && (
        <div className="space-y-5">
          <div className="bg-black/40 border border-slate-800 rounded-[2rem] p-5">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500 mb-2">Tu respuesta{session.attempts.length > 1 && ` (intento ${session.attempts.length})`}</p>
            <p className="whitespace-pre-wrap text-sm text-slate-200">{attempt.reply}</p>
          </div>

          <ScoreCard attempt={attempt} previous={previousAttempt} />
          {session.attempts.length > 1 && <Comparison attempts={session.attempts} moment={session.moment} />}

          <button
            onClick={() => setShowTutor((v) => !v)}
            className={`w-full p-5 rounded-[2rem] border font-black uppercase tracking-[0.3em] text-xs flex items-center justify-center gap-3 transition-all ${showTutor ? 'bg-blue-600/10 border-blue-500 text-blue-300' : 'bg-blue-600 border-blue-600 text-white hover:bg-blue-500'}`}
          >
            <GraduationCap size={18} /> Recomendación del tutor <ChevronDown size={18} className={`transition-transform ${showTutor ? 'rotate-180' : ''}`} />
          </button>
          {showTutor && (
            <>
              <TutorPanel attempt={attempt} moment={session.moment} elapsed={elapsed} onExtra={addExample} extraLoading={extraLoading} />
              {recMissing && <button onClick={regenerateRec} className="w-full p-3 rounded-full border border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-300">Generar la recomendación</button>}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <button onClick={retry} disabled={evaluating} className="p-4 rounded-[1.5rem] border border-purple-500/40 text-purple-300 hover:bg-purple-500/10 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-30"><Repeat size={14} /> Reintentar</button>
            <button onClick={() => onConverse(practiceToLead(session, context), practiceObjection(session), session)} disabled={evaluating} className="p-4 rounded-[1.5rem] border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-30"><MessagesSquare size={14} /> Continuar como conversación</button>
            <button onClick={reset} disabled={evaluating} className="p-4 rounded-[1.5rem] border border-slate-700 text-slate-300 hover:bg-slate-800 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-30"><Plus size={14} /> {exercise ? 'Empezar de nuevo' : 'Nuevo escenario'}</button>
          </div>
          <p className="text-[11px] text-slate-600 text-center">El entrenamiento libre no da XP: es práctica pura.</p>
        </div>
      )}
    </div>
  );
}

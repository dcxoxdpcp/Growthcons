import React, { useRef, useState } from 'react';
import { ChevronRight, FlaskConical, RefreshCw, Play, CheckCircle2, XCircle } from 'lucide-react';
import { runBenchmark, TASK_COUNT } from './runBenchmark.js';
import { CASES } from './cases.js';
import { MODEL } from '../lib/ai/providers/claudeArtifact.js';

// Los resultados se guardan en la base de datos de la página para que Claude Code los lea y los analice.
async function saveResult(runId, r) {
  try {
    const db = await window.claude?.use?.('db');
    if (db) await db.collection('bench').doc(`${runId}_${r.id}`).set({ run: runId, ...r });
    return !!db;
  } catch {
    return false;
  }
}

export default function BenchmarkView({ onBack }) {
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);
  const [saved, setSaved] = useState(null);
  const [runId, setRunId] = useState(null);
  const total = TASK_COUNT();
  const ctrl = useRef(null);

  const start = async () => {
    const id = new Date().toISOString().replace(/[:.]/g, '-');
    setRunId(id);
    setResults([]);
    setRunning(true);
    ctrl.current = new AbortController();
    let anySaved = false;
    await runBenchmark({
      signal: ctrl.current.signal,
      onResult: async (r) => {
        setResults((list) => [...list, r]);
        if (await saveResult(id, r)) anySaved = true;
        setSaved(anySaved);
      },
    });
    setRunning(false);
  };

  const evals = results.filter((r) => r.kind === 'evaluacion');
  const score = (c, l) => evals.find((r) => r.case === c && r.label === l)?.score;
  const models = [...new Set(results.map((r) => r.model).filter(Boolean))];
  const avgMs = results.length ? Math.round(results.reduce((a, r) => a + r.ms, 0) / results.length / 1000) : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-6 text-slate-200 animate-in fade-in duration-500">
      <button onClick={onBack} className="text-slate-600 hover:text-white font-black text-[10px] uppercase tracking-[0.4em] flex items-center gap-3"><ChevronRight className="rotate-180" size={20} /> Volver</button>
      <div className="space-y-2">
        <h2 className="text-3xl font-black tracking-tighter text-white flex items-center gap-3"><FlaskConical className="text-amber-400" /> Prueba de calidad del modelo</h2>
        <p className="text-sm text-slate-400">Ejecuta {total} llamadas con {MODEL} sobre ejercicios reales: 7 ejercicios con una respuesta débil, una media y una fuerte; repeticiones para medir consistencia; recomendaciones con ejemplos; y evaluaciones de conversación. Usa tu cupo de Claude y tarda varios minutos. No cierres la página mientras corre.</p>
      </div>
      <button onClick={start} disabled={running} className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 p-5 rounded-[2rem] font-black text-black flex items-center justify-center gap-3 text-xs tracking-[0.3em] uppercase">
        {running ? <><RefreshCw size={18} className="animate-spin" /> Ejecutando {results.length}/{total}</> : <><Play size={18} /> Ejecutar prueba</>}
      </button>
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 text-xs">
            <span className="px-3 py-2 rounded-2xl bg-slate-900 border border-slate-800">Modelo que respondió: <b className="text-white">{models.join(', ') || '—'}</b></span>
            <span className="px-3 py-2 rounded-2xl bg-slate-900 border border-slate-800">Tiempo medio: <b className="text-white">{avgMs}s</b></span>
            <span className="px-3 py-2 rounded-2xl bg-slate-900 border border-slate-800">Fallos: <b className={results.some((r) => !r.ok) ? 'text-red-400' : 'text-green-400'}>{results.filter((r) => !r.ok).length}</b></span>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-900 text-[10px] uppercase tracking-widest text-slate-500"><tr><th className="text-left p-3">Ejercicio</th><th className="p-3">Débil</th><th className="p-3">Media</th><th className="p-3">Fuerte</th><th className="p-3">Orden</th></tr></thead>
              <tbody>
                {CASES.map((c) => {
                  const [d, m, f] = ['debil', 'media', 'fuerte'].map((l) => score(c.exercise, l));
                  const done = [d, m, f].every((x) => x != null);
                  return (
                    <tr key={c.exercise} className="border-t border-slate-800">
                      <td className="p-3 text-slate-300">{c.exercise}</td>
                      <td className="p-3 text-center">{d ?? '…'}</td><td className="p-3 text-center">{m ?? '…'}</td><td className="p-3 text-center">{f ?? '…'}</td>
                      <td className="p-3 text-center">{done ? (d < m && m < f ? <CheckCircle2 size={16} className="inline text-green-400" /> : <XCircle size={16} className="inline text-red-400" />) : '…'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!running && <p className={`text-sm ${saved ? 'text-green-400' : 'text-amber-400'}`}>{saved ? `Resultados guardados (ejecución ${runId}). Avísale a Claude Code que terminó.` : 'No se pudieron guardar los resultados en la página; comparte una captura de esta tabla.'}</p>}
          {results.filter((r) => !r.ok).map((r) => <p key={r.id} className="text-[11px] text-red-400">{r.id}: {r.error}</p>)}
        </div>
      )}
    </div>
  );
}

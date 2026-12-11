// Ejecuta la batería de prueba con el proveedor de IA activo, usando las mismas funciones que la app.
import { CASES, ROLEPLAY_CASES } from './cases.js';
import { getPack } from '../packs/index.js';
import { buyerContext } from '../saas/context.js';
import { evaluatePractice, recommend, generateClientLine } from '../features/practice/practice.js';
import { evaluateObjectionTurn, classifyObjection, startingResistance } from '../game/objections.js';
import { lastCall } from '../lib/ai/providers/claudeArtifact.js';

const findExercise = (packId, exId) => {
  const pack = getPack(packId);
  const ex = pack.modules.flatMap((m) => m.exercises).find((e) => e.id === exId);
  return { pack, ex, buyer: pack.buyers.find((b) => b.id === ex.buyer) };
};

const inputFor = (packId, exId, reply) => {
  const { ex, buyer } = findExercise(packId, exId);
  return { scenario: ex.scenario, moment: ex.moment, channel: ex.channel, clientLine: ex.clientLine || '', goal: ex.goal, frameworks: ex.frameworks, context: buyerContext(buyer), reply };
};

/** Lista de tareas: cada una devuelve un objeto plano con el resultado. */
export function buildTasks() {
  const tasks = [];
  for (const c of CASES) {
    for (const [label, reply] of Object.entries(c.answers)) {
      tasks.push({ id: `eval_${c.exercise}_${label}`, kind: 'evaluacion', case: c.exercise, label, run: () => evaluatePractice(inputFor(c.pack, c.exercise, reply), { mode: 'ia' }) });
    }
  }
  // Consistencia: la misma respuesta "media" evaluada una segunda vez.
  for (const c of CASES.slice(0, 3)) {
    tasks.push({ id: `eval_${c.exercise}_media_rep`, kind: 'repeticion', case: c.exercise, label: 'media', run: () => evaluatePractice(inputFor(c.pack, c.exercise, c.answers.media), { mode: 'ia' }) });
  }
  for (const c of CASES) {
    tasks.push({ id: `rec_${c.exercise}`, kind: 'recomendacion', case: c.exercise, label: 'media', run: () => recommend(inputFor(c.pack, c.exercise, c.answers.media), { mode: 'ia' }) });
  }
  for (const r of ROLEPLAY_CASES) {
    const { pack, ex, buyer } = findExercise(r.pack, r.exercise);
    const lead = { nicheName: `${buyer.role} · ${buyer.org}`, activePain: buyer.pains[0], intel: {}, persona: `${buyer.role} de ${buyer.org}. ${buyer.description}`, brief: { descripcion: ex.scenario, objeciones: buyer.objections } };
    const objection = { text: ex.clientLine, tipo: classifyObjection(ex.clientLine) };
    tasks.push({
      id: `turn_${r.exercise}_${r.label === 'débil' ? 'debil' : 'fuerte'}`, kind: 'conversacion', case: r.exercise, label: r.label,
      run: () => evaluateObjectionTurn({ lead, history: [{ role: 'ceo', text: ex.clientLine }], reply: r.reply, objection, resistance: startingResistance(ex.difficulty), mode: 'ia' }),
    });
    void pack;
  }
  const { ex: seg } = findExercise('seguros', 'seg_p1');
  tasks.push({ id: 'cliente_seg_p1', kind: 'frase_cliente', case: 'seg_p1', label: '', run: () => generateClientLine({ scenario: seg.scenario, moment: 'objecion', channel: seg.channel, mode: 'ia' }) });
  return tasks;
}

/** Resume el resultado de una tarea en algo pequeño y legible para guardar. */
export function summarize(task, result, ms) {
  const base = { id: task.id, kind: task.kind, case: task.case, label: task.label, ms, model: lastCall?.model || null };
  if (task.kind === 'evaluacion' || task.kind === 'repeticion') {
    return { ...base, ok: result.origin === 'ia', error: result.error || null, score: result.score, veredicto: result.veredicto,
      criterios: result.criterios.map((c) => `${c.id} ${c.puntos}/${c.max}: ${c.justificacion}`), fortalezas: result.fortalezas, mejoras: result.mejoras,
      frases: (result.frases || []).map((f) => `[${f.tipo}] "${f.cita}" → ${f.comentario}`), objecion_probable: result.objecion_probable };
  }
  if (task.kind === 'recomendacion') {
    return { ...base, ok: result.origin === 'ia', error: result.error || null, comentario: result.comentario, enfoque: result.enfoque,
      ejemplos: result.ejemplos.map((e) => ({ framework: e.framework, texto: e.texto, partes: e.partes.length, por_que: e.por_que_funciona })) };
  }
  if (task.kind === 'conversacion') {
    return { ...base, ok: result.origin === 'ia', error: null, total: result.total, etapas: Object.fromEntries(Object.entries(result.etapas).map(([k, v]) => [k, `${v.puntos}: ${v.comentario}`])),
      feedback: result.feedback, si_avanza: result.respuesta_si_avanza, si_resiste: result.respuesta_si_resiste };
  }
  return { ...base, ok: true, error: null, texto: result };
}

/** Ejecuta con concurrencia limitada. onResult(resumen) por cada tarea terminada. */
export async function runBenchmark({ onResult, concurrency = 2, signal } = {}) {
  const tasks = buildTasks();
  let next = 0;
  const worker = async () => {
    while (next < tasks.length && !signal?.aborted) {
      const task = tasks[next++];
      const t0 = Date.now();
      try {
        const result = await task.run();
        onResult(summarize(task, result, Date.now() - t0));
      } catch (e) {
        onResult({ id: task.id, kind: task.kind, case: task.case, label: task.label, ms: Date.now() - t0, ok: false, error: e.message });
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return tasks.length;
}

export const TASK_COUNT = () => buildTasks().length;

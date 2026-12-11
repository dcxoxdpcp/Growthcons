// Historial de entrenamiento libre en localStorage (solo en este navegador).
import { criteriaFor, MOMENTS } from './practice.js';

const KEY = 'growth-tutor:practice:v1';
const MAX_ITEMS = 40;

export function loadPractice() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_ITEMS)));
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}

export function upsertPractice(session) {
  const next = [session, ...loadPractice().filter((s) => s.id !== session.id)].slice(0, MAX_ITEMS);
  save(next);
  return next;
}

export function deletePractice(id) {
  const next = loadPractice().filter((s) => s.id !== id);
  save(next);
  return next;
}

/** Almacén local (este navegador). La versión para empresas usa uno en Supabase con la misma forma. */
export const localPracticeStore = {
  load: async () => loadPractice(),
  upsert: async (session) => { upsertPractice(session); },
  remove: async (id) => { deletePractice(id); },
};

export const bestScore = (session) => Math.max(0, ...session.attempts.map((a) => a.evaluation.score));

/** Progreso: nota media por momento (mejor intento de cada escenario) y criterio más débil. */
export function progressSummary(list) {
  const done = list.filter((s) => s.attempts?.length);
  const byMoment = MOMENTS.map((m) => {
    const items = done.filter((s) => s.moment === m.id);
    return { ...m, count: items.length, avg: items.length ? Math.round(items.reduce((a, s) => a + bestScore(s), 0) / items.length) : null };
  });
  const ratios = {};
  for (const s of done) {
    const labels = Object.fromEntries(criteriaFor(s.moment).map((c) => [c.id, c.label]));
    for (const a of s.attempts) {
      for (const c of a.evaluation.criterios) {
        const k = labels[c.id] || c.id;
        ratios[k] = ratios[k] || { sum: 0, n: 0 };
        ratios[k].sum += c.puntos / c.max;
        ratios[k].n += 1;
      }
    }
  }
  const weakest = Object.entries(ratios)
    .filter(([, v]) => v.n >= 2)
    .map(([label, v]) => ({ label, pct: Math.round((v.sum / v.n) * 100) }))
    .sort((a, b) => a.pct - b.pct)[0] || null;
  return { total: done.length, byMoment, weakest };
}

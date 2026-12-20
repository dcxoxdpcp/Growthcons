// Acceso a datos de la versión para empresas (Supabase). Toda la seguridad está en las reglas RLS.
import { supabase } from '../lib/supabase.js';
import { PASS_SCORE } from '../features/practice/practice.js';

const check = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

export async function loadMemberships(userId) {
  return check(await supabase
    .from('memberships')
    .select('role, full_name, email, org_id, organizations(id, name, pack_id, plan, seats, monthly_ai_limit)')
    .eq('user_id', userId)
    .order('created_at'));
}

export const acceptInvitations = async (fullName) => check(await supabase.rpc('accept_invitations', { p_full_name: fullName || null }));

export const createOrganization = async (name, packId, fullName) =>
  check(await supabase.rpc('create_organization', { p_name: name, p_pack_id: packId, p_full_name: fullName }));

export async function updateOrganization(orgId, patch) {
  check(await supabase.from('organizations').update(patch).eq('id', orgId));
}

export async function loadProfile(orgId) {
  return check(await supabase.from('company_profiles').select('*').eq('org_id', orgId).maybeSingle());
}

export async function saveProfile(orgId, userId, fields) {
  check(await supabase.from('company_profiles').update({ ...fields, updated_at: new Date().toISOString(), updated_by: userId }).eq('org_id', orgId));
}

// ---------- Práctica (misma forma que el historial local) ----------

const rowToSession = (r) => ({
  id: r.id,
  date: r.created_at,
  scenario: r.scenario,
  moment: r.moment,
  channel: r.channel,
  clientLine: r.client_line,
  attempts: r.attempts || [],
  exerciseId: r.exercise_id || undefined,
  goal: r.meta?.goal,
  frameworks: r.meta?.frameworks,
});

export function makePracticeStore(orgId, userId) {
  return {
    load: async () =>
      check(await supabase.from('practice_sessions').select('*').eq('org_id', orgId).eq('user_id', userId).order('updated_at', { ascending: false }).limit(40)).map(rowToSession),
    upsert: async (s) => {
      check(await supabase.from('practice_sessions').upsert({
        id: s.id,
        org_id: orgId,
        user_id: userId,
        exercise_id: s.exerciseId || null,
        moment: s.moment,
        channel: s.channel,
        scenario: s.scenario,
        client_line: s.clientLine || '',
        attempts: s.attempts,
        meta: { goal: s.goal || null, frameworks: s.frameworks || null },
        best_score: Math.max(0, ...s.attempts.map((a) => a.evaluation?.score || 0)),
        updated_at: new Date().toISOString(),
      }));
    },
    remove: async (id) => { check(await supabase.from('practice_sessions').delete().eq('id', id)); },
  };
}

export async function saveRoleplay(orgId, userId, { exerciseId, won, turns }) {
  const avg = turns.length ? Math.round(turns.reduce((a, t) => a + t.evaluation.total, 0) / turns.length) : 0;
  const slim = turns.map((t) => ({ reply: t.reply, total: t.evaluation.total, etapas: t.evaluation.etapas, resistance: t.resistanceAfter }));
  check(await supabase.from('roleplay_sessions').insert({ org_id: orgId, user_id: userId, exercise_id: exerciseId || null, won, avg_score: avg, turns: slim }));
}

/** Progreso del usuario por ejercicio: { [exerciseId]: { best, attempts, wins, plays } }. */
export async function loadMyProgress(orgId, userId) {
  const [practice, roleplay] = await Promise.all([
    supabase.from('practice_sessions').select('exercise_id, best_score').eq('org_id', orgId).eq('user_id', userId).not('exercise_id', 'is', null),
    supabase.from('roleplay_sessions').select('exercise_id, won, avg_score').eq('org_id', orgId).eq('user_id', userId).not('exercise_id', 'is', null),
  ]);
  const out = {};
  const get = (id) => (out[id] = out[id] || { best: 0, attempts: 0, wins: 0, plays: 0 });
  for (const r of check(practice)) { const p = get(r.exercise_id); p.best = Math.max(p.best, r.best_score); p.attempts += 1; }
  for (const r of check(roleplay)) { const p = get(r.exercise_id); p.plays += 1; if (r.won) p.wins += 1; p.best = Math.max(p.best, r.avg_score); }
  return out;
}

// ---------- Equipo (dueño y gerentes) ----------

export async function loadTeam(orgId) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [members, invites, practice, roleplay, usage] = await Promise.all([
    supabase.from('memberships').select('user_id, role, full_name, email, created_at').eq('org_id', orgId).order('created_at'),
    supabase.from('invitations').select('id, email, role, created_at').eq('org_id', orgId).is('accepted_at', null).order('created_at'),
    supabase.from('practice_sessions').select('user_id, exercise_id, moment, best_score, updated_at').eq('org_id', orgId).gte('updated_at', since),
    supabase.from('roleplay_sessions').select('user_id, exercise_id, won, avg_score, created_at').eq('org_id', orgId).gte('created_at', since),
    supabase.rpc('ai_usage_this_month', { p_org: orgId }),
  ]);
  const ps = check(practice);
  const rs = check(roleplay);
  const team = check(members).map((m) => {
    const mine = ps.filter((p) => p.user_id === m.user_id);
    const plays = rs.filter((r) => r.user_id === m.user_id);
    const last = [...mine.map((p) => p.updated_at), ...plays.map((r) => r.created_at)].sort().pop() || null;
    return {
      ...m,
      scenarios: mine.length,
      avg: mine.length ? Math.round(mine.reduce((a, p) => a + p.best_score, 0) / mine.length) : null,
      // Aprobado: nota 70+ en práctica o conversación ganada.
      exercisesPassed: new Set([
        ...mine.filter((p) => p.exercise_id && p.best_score >= PASS_SCORE).map((p) => p.exercise_id),
        ...plays.filter((r) => r.exercise_id && r.won).map((r) => r.exercise_id),
      ]).size,
      plays: plays.length,
      wins: plays.filter((r) => r.won).length,
      last,
    };
  });
  return { team, invites: check(invites), usage: check(usage) };
}

export const inviteMember = async (orgId, email, role) => check(await supabase.rpc('invite_member', { p_org: orgId, p_email: email, p_role: role }));
export async function cancelInvite(id) { check(await supabase.from('invitations').delete().eq('id', id)); }
export async function removeMember(orgId, userId) { check(await supabase.from('memberships').delete().eq('org_id', orgId).eq('user_id', userId)); }

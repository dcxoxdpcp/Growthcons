import React, { useEffect, useState } from 'react';
import { RefreshCw, Save, UserPlus, Trash2, Mail, Users, Gauge, Check } from 'lucide-react';
import { PACKS } from '../packs/index.js';
import { PROFILE_FIELDS } from './context.js';
import { levelFromScore } from '../features/practice/practice.js';
import { saveProfile, updateOrganization, loadTeam, inviteMember, cancelInvite, removeMember } from './data.js';

const field = 'w-full bg-black border border-slate-800 rounded-2xl p-4 text-base text-white placeholder:text-slate-600 focus:border-blue-500 outline-none resize-none';
const btn = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-[10px] font-black uppercase tracking-widest disabled:opacity-40';
const ROLE_LABEL = { owner: 'Dueño', manager: 'Gerente', rep: 'Vendedor' };
const INVITE_ERRORS = { no_seats: 'No quedan licencias disponibles en tu plan.', forbidden: 'No tienes permiso para esta invitación.', invalid_role: 'Rol inválido.' };

/** Perfil de la empresa: lo que el tutor usa para personalizar evaluaciones y ejemplos. */
export function CompanyProfileView({ org, pack, profile, isOwner, userId, onSaved }) {
  const [values, setValues] = useState(() => Object.fromEntries(PROFILE_FIELDS.map(([k]) => [k, profile?.[k] || ''])));
  const [name, setName] = useState(org.name);
  const [packId, setPackId] = useState(org.pack_id);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await saveProfile(org.id, userId, values);
      if (isOwner && (name.trim() !== org.name || packId !== org.pack_id)) await updateOrganization(org.id, { name: name.trim(), pack_id: packId });
      await onSaved();
      setMsg({ ok: true, text: 'Guardado. El tutor ya usa esta información.' });
    } catch (e) {
      setMsg({ ok: false, text: `No se pudo guardar (${e.message}).` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-3xl font-black tracking-tighter text-white">Perfil de la empresa</h2>
        <p className="text-sm text-slate-400">Todo lo que escribas aquí se envía al tutor en cada evaluación, para que califique y escriba ejemplos con tus productos, precios y casos reales. No incluyas datos personales de clientes.</p>
      </div>

      {isOwner && (
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1"><span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Nombre</span>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="space-y-1"><span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Rubro (cambia el inicio y los ejercicios)</span>
            <select className={field} value={packId} onChange={(e) => setPackId(e.target.value)}>
              {PACKS.map((p) => <option key={p.id} value={p.id}>{p.icon} {p.name}</option>)}
            </select>
          </label>
        </div>
      )}

      {PROFILE_FIELDS.map(([k, label]) => (
        <label key={k} className="block space-y-1">
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">{label}</span>
          <textarea className={field} rows={3} value={values[k]} placeholder={pack.profileHints?.[k] || ''} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} maxLength={2000} />
        </label>
      ))}

      <button onClick={save} disabled={busy} className={`${btn} w-full bg-blue-600 hover:bg-blue-500 text-white py-4`}>
        {busy ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />} Guardar perfil
      </button>
      {msg && <p className={`text-sm ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</p>}
    </div>
  );
}

const ago = (iso) => {
  if (!iso) return 'sin actividad';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`;
};

/** Equipo: miembros, invitaciones, actividad de los últimos 30 días y uso de IA. */
export function TeamView({ org, me, pack }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('rep');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const isOwner = me.role === 'owner';
  const total = pack.modules.reduce((a, m) => a + m.exercises.length, 0);

  const refresh = () => loadTeam(org.id).then(setData, (e) => setError(e.message));
  useEffect(() => { refresh(); }, [org.id]);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await inviteMember(org.id, email.trim(), role);
      setNotice({ ok: true, text: `Invitación registrada. Pídele a ${email.trim()} que cree su cuenta con ese correo en ${window.location.origin}.` });
      setEmail('');
      await refresh();
    } catch (err) {
      setNotice({ ok: false, text: INVITE_ERRORS[err.message] || `No se pudo invitar (${err.message}).` });
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn) => {
    try { await fn(); await refresh(); } catch (e) { setNotice({ ok: false, text: e.message }); }
  };

  if (error) return <p className="text-red-400 text-sm">No se pudo cargar el equipo ({error}).</p>;
  if (!data) return <p className="text-slate-500 text-sm flex items-center gap-2"><RefreshCw size={14} className="animate-spin" /> Cargando equipo...</p>;

  const used = data.team.length + data.invites.length;
  const ranked = [...data.team].sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black tracking-tighter text-white">Equipo</h2>
          <p className="text-sm text-slate-400">Actividad de los últimos 30 días.</p>
        </div>
        <div className="flex gap-3 text-xs">
          <span className="px-3 py-2 rounded-2xl bg-slate-900 border border-slate-800 inline-flex items-center gap-2"><Users size={14} className="text-blue-400" /> {used}/{org.seats} licencias</span>
          {data.usage !== null && <span className="px-3 py-2 rounded-2xl bg-slate-900 border border-slate-800 inline-flex items-center gap-2"><Gauge size={14} className="text-amber-400" /> IA este mes: {data.usage}/{org.monthly_ai_limit}</span>}
        </div>
      </div>

      <div className="overflow-x-auto rounded-[1.5rem] border border-slate-800">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-slate-900 text-[10px] uppercase tracking-widest text-slate-500">
            <tr><th className="text-left p-3">Persona</th><th className="p-3">Rol</th><th className="p-3">Nivel medio</th><th className="p-3">Ejercicios</th><th className="p-3">Conversaciones</th><th className="p-3">Última actividad</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {ranked.map((m) => (
              <tr key={m.user_id} className="border-t border-slate-800">
                <td className="p-3"><p className="text-white font-bold">{m.full_name || m.email}</p><p className="text-[11px] text-slate-500">{m.email}</p></td>
                <td className="p-3 text-center text-slate-300">{ROLE_LABEL[m.role]}</td>
                <td className={`p-3 text-center font-black ${m.avg == null ? 'text-slate-600' : m.avg >= 70 ? 'text-green-400' : m.avg >= 55 ? 'text-amber-400' : 'text-red-400'}`}>{m.avg == null ? '—' : <>{levelFromScore(m.avg).label} <span className="text-[10px] text-slate-500 font-normal">({m.avg})</span></>}</td>
                <td className="p-3 text-center text-slate-300">{m.exercisesPassed}/{total}</td>
                <td className="p-3 text-center text-slate-300">{m.plays ? `${m.wins}/${m.plays} ganadas` : '—'}</td>
                <td className="p-3 text-center text-slate-400">{ago(m.last)}</td>
                <td className="p-3 text-right">
                  {m.role !== 'owner' && m.user_id !== me.user_id && (isOwner || m.role === 'rep') && (
                    <button onClick={() => window.confirm(`¿Quitar a ${m.full_name || m.email} del equipo?`) && act(() => removeMember(org.id, m.user_id))} className="text-slate-600 hover:text-red-400 p-1" title="Quitar del equipo"><Trash2 size={14} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form onSubmit={invite} className="p-5 rounded-[1.5rem] border border-slate-800 bg-slate-900/40 space-y-3">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Invitar a alguien</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input className={`${field} py-3`} type="email" required placeholder="correo@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className={`${field} py-3 sm:w-44`} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="rep">Vendedor</option>
            {isOwner && <option value="manager">Gerente</option>}
          </select>
          <button disabled={busy || used >= org.seats} className={`${btn} bg-blue-600 hover:bg-blue-500 text-white shrink-0`}>{busy ? <RefreshCw size={14} className="animate-spin" /> : <UserPlus size={14} />} Invitar</button>
        </div>
        {used >= org.seats && <p className="text-[11px] text-amber-400">Usaste todas las licencias del plan.</p>}
        {notice && <p className={`text-sm ${notice.ok ? 'text-green-400' : 'text-red-400'}`}>{notice.ok && <Check size={14} className="inline mr-1" />}{notice.text}</p>}
        {data.invites.length > 0 && (
          <div className="space-y-2 pt-2">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Invitaciones pendientes</p>
            {data.invites.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-3 text-sm bg-black/40 rounded-2xl px-4 py-2">
                <span className="text-slate-300 truncate"><Mail size={12} className="inline mr-2 text-slate-500" />{i.email} · {ROLE_LABEL[i.role]}</span>
                <button type="button" onClick={() => act(() => cancelInvite(i.id))} className="text-slate-600 hover:text-red-400" title="Cancelar invitación"><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}

-- Growth Tutor para empresas: organizaciones, miembros, perfil de empresa, práctica y uso de IA.
-- Ejecutar una vez en el SQL Editor de Supabase (o con `supabase db push`).
-- Todas las tablas tienen RLS: cada empresa solo ve sus propios datos.

create extension if not exists pgcrypto;

-- ---------- Tablas ----------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  pack_id text not null,
  plan text not null default 'trial',
  seats int not null default 5,
  monthly_ai_limit int not null default 300,   -- llamadas a la IA por mes para toda la empresa
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.memberships (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'rep')),
  full_name text,
  email text,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index memberships_user_idx on public.memberships(user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(email)),
  role text not null default 'rep' check (role in ('manager', 'rep')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (org_id, email)
);

create table public.company_profiles (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  productos text not null default '',
  diferenciadores text not null default '',
  precios text not null default '',
  casos text not null default '',
  objeciones text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

-- Una fila por escenario practicado; los intentos (respuesta + evaluación + recomendación) van en JSON.
create table public.practice_sessions (
  id text primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text,
  moment text not null,
  channel text not null,
  scenario text not null,
  client_line text not null default '',
  attempts jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,       -- objetivo y metodologías sugeridas del ejercicio
  best_score int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index practice_sessions_org_idx on public.practice_sessions(org_id, user_id, updated_at desc);

-- Conversaciones del simulador de objeciones.
create table public.roleplay_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text,
  won boolean not null,
  avg_score int not null,
  turns jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index roleplay_sessions_org_idx on public.roleplay_sessions(org_id, user_id, created_at desc);

-- Lo escribe solo la función "ai" (con la clave de servicio).
create table public.ai_usage (
  id bigint generated always as identity primary key,
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  tier text,
  model text,
  input_tokens int,
  output_tokens int,
  created_at timestamptz not null default now()
);
create index ai_usage_org_month_idx on public.ai_usage(org_id, created_at);

-- ---------- Funciones de apoyo ----------

create or replace function public.is_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where org_id = p_org and user_id = auth.uid());
$$;

create or replace function public.has_role(p_org uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where org_id = p_org and user_id = auth.uid() and role = any(p_roles));
$$;

-- Crea una empresa y deja al usuario actual como dueño.
create or replace function public.create_organization(p_name text, p_pack_id text, p_full_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into organizations (name, pack_id, created_by) values (trim(p_name), p_pack_id, auth.uid()) returning id into v_org;
  insert into memberships (org_id, user_id, role, full_name, email)
  values (v_org, auth.uid(), 'owner', nullif(trim(p_full_name), ''), lower(auth.jwt() ->> 'email'));
  insert into company_profiles (org_id, updated_by) values (v_org, auth.uid());
  return v_org;
end $$;

-- Acepta las invitaciones pendientes para el correo del usuario actual.
create or replace function public.accept_invitations(p_full_name text default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_email text := lower(auth.jwt() ->> 'email'); v_count int := 0; r record;
begin
  if auth.uid() is null or v_email is null then return 0; end if;
  for r in select * from invitations where email = v_email and accepted_at is null loop
    insert into memberships (org_id, user_id, role, full_name, email)
    values (r.org_id, auth.uid(), r.role, nullif(trim(p_full_name), ''), v_email)
    on conflict (org_id, user_id) do nothing;
    update invitations set accepted_at = now() where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Invita a un miembro respetando el número de licencias.
create or replace function public.invite_member(p_org uuid, p_email text, p_role text default 'rep')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_used int; v_seats int;
begin
  if not has_role(p_org, array['owner', 'manager']) then raise exception 'forbidden'; end if;
  if p_role not in ('manager', 'rep') then raise exception 'invalid_role'; end if;
  if p_role = 'manager' and not has_role(p_org, array['owner']) then raise exception 'forbidden'; end if;
  select seats into v_seats from organizations where id = p_org;
  select (select count(*) from memberships where org_id = p_org)
       + (select count(*) from invitations where org_id = p_org and accepted_at is null)
    into v_used;
  if v_used >= v_seats then raise exception 'no_seats'; end if;
  insert into invitations (org_id, email, role, invited_by)
  values (p_org, lower(trim(p_email)), p_role, auth.uid())
  on conflict (org_id, email) do update set role = excluded.role, accepted_at = null, invited_by = excluded.invited_by
  returning id into v_id;
  return v_id;
end $$;

-- Uso de IA del mes en curso (para mostrar al dueño o gerente).
create or replace function public.ai_usage_this_month(p_org uuid)
returns int language sql stable security definer set search_path = public as $$
  select case when has_role(p_org, array['owner', 'manager'])
    then (select count(*)::int from ai_usage where org_id = p_org and created_at >= date_trunc('month', now()))
    else null end;
$$;

-- ---------- RLS ----------

alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.company_profiles enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.roleplay_sessions enable row level security;
alter table public.ai_usage enable row level security;

-- Plan, licencias y límite de IA no se pueden cambiar desde la app: solo nombre y rubro.
revoke insert, update, delete on public.organizations from anon, authenticated;
grant update (name, pack_id) on public.organizations to authenticated;

create policy org_select on public.organizations for select using (is_member(id));
create policy org_update on public.organizations for update using (has_role(id, array['owner'])) with check (has_role(id, array['owner']));

create policy mem_select on public.memberships for select using (is_member(org_id));
create policy mem_update_self on public.memberships for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy mem_delete on public.memberships for delete using (
  role <> 'owner' and (has_role(org_id, array['owner']) or (has_role(org_id, array['manager']) and role = 'rep'))
);
-- Cada usuario solo puede cambiar su nombre, no su rol ni su empresa.
revoke insert, update on public.memberships from anon, authenticated;
grant update (full_name) on public.memberships to authenticated;

create policy inv_select on public.invitations for select using (has_role(org_id, array['owner', 'manager']));
create policy inv_delete on public.invitations for delete using (has_role(org_id, array['owner', 'manager']));
revoke insert, update on public.invitations from anon, authenticated;

create policy cp_select on public.company_profiles for select using (is_member(org_id));
create policy cp_update on public.company_profiles for update using (has_role(org_id, array['owner', 'manager'])) with check (has_role(org_id, array['owner', 'manager']));

create policy ps_select on public.practice_sessions for select using (
  (user_id = auth.uid() and is_member(org_id)) or has_role(org_id, array['owner', 'manager'])
);
create policy ps_insert on public.practice_sessions for insert with check (user_id = auth.uid() and is_member(org_id));
create policy ps_update on public.practice_sessions for update using (user_id = auth.uid()) with check (user_id = auth.uid() and is_member(org_id));
create policy ps_delete on public.practice_sessions for delete using (user_id = auth.uid());

create policy rp_select on public.roleplay_sessions for select using (
  (user_id = auth.uid() and is_member(org_id)) or has_role(org_id, array['owner', 'manager'])
);
create policy rp_insert on public.roleplay_sessions for insert with check (user_id = auth.uid() and is_member(org_id));

create policy usage_select on public.ai_usage for select using (has_role(org_id, array['owner', 'manager']));
revoke insert, update, delete on public.ai_usage from anon, authenticated;

grant execute on function public.create_organization(text, text, text) to authenticated;
grant execute on function public.accept_invitations(text) to authenticated;
grant execute on function public.invite_member(uuid, text, text) to authenticated;
grant execute on function public.ai_usage_this_month(uuid) to authenticated;

-- ============================================================================
-- WU-Digital Core — Esquema Supabase (PostgreSQL)
-- ----------------------------------------------------------------------------
-- Cómo aplicar:
--   1. Supabase Dashboard → SQL Editor → New query.
--   2. Pega todo este archivo y pulsa Run (o usa: supabase db push / psql).
-- Es idempotente: puede ejecutarse varias veces sin romper datos existentes.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Utilidades
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.mask_name(p_name text)
returns text
language sql
immutable
as $$
  select coalesce(string_agg(left(part, 1) || '***', ' ' order by ord), '***')
  from unnest(regexp_split_to_array(trim(coalesce(p_name, '')), '\s+')) with ordinality as t(part, ord)
  where part <> '';
$$;

-- ----------------------------------------------------------------------------
-- 1. Perfiles (1:1 con auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'client' check (role in ('client', 'agent', 'compliance')),
  name text not null default '',
  email text not null,
  phone text not null default '',
  avatar text,
  kyc_status text not null default 'no_iniciado'
    check (kyc_status in ('no_iniciado', 'en_revision', 'aprobado', 'rechazado')),
  kyc_level smallint not null default 0 check (kyc_level between 0 and 2),
  risk_level text not null default 'bajo' check (risk_level in ('bajo', 'medio', 'alto')),
  country_code text not null default 'ES',
  city text,
  address text not null default '',
  document_type text,
  document_number text,
  nationality text,
  biometric_renewed_at timestamptz,
  mfa_enabled boolean not null default true,
  notifications_enabled boolean not null default true,
  preferred_currency text not null default 'EUR',
  preferred_language text not null default 'es' check (preferred_language in ('es', 'en')),
  -- Solo referencias tokenizadas de pago (marca + últimos 4); nunca PAN ni CVV.
  payment_methods jsonb not null default '[]'::jsonb,
  kyc_docs jsonb not null default '{}'::jsonb,
  employee_code text,
  terminal text,
  shift text,
  initial_cash numeric(14, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Crea automáticamente el perfil cuando se registra una cuenta en Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, phone, country_code, preferred_language)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'country_code', ''), 'ES'),
    case when new.raw_user_meta_data ->> 'preferred_language' = 'en' then 'en' else 'es' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: crea perfiles para cuentas de Auth que ya existan.
insert into public.profiles (id, name, email, phone, country_code, preferred_language)
select
  u.id,
  coalesce(nullif(u.raw_user_meta_data ->> 'name', ''), split_part(u.email, '@', 1)),
  u.email,
  coalesce(u.raw_user_meta_data ->> 'phone', ''),
  coalesce(nullif(u.raw_user_meta_data ->> 'country_code', ''), 'ES'),
  case when u.raw_user_meta_data ->> 'preferred_language' = 'en' then 'en' else 'es' end
from auth.users u
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. Beneficiarios
-- ----------------------------------------------------------------------------
create table if not exists public.beneficiaries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  country_code text not null,
  city text not null,
  delivery_method text not null default 'cash'
    check (delivery_method in ('cash', 'bank', 'wallet')),
  phone text,
  bank text,
  account_number text,
  avatar text,
  created_at timestamptz not null default now()
);
create index if not exists beneficiaries_owner_idx on public.beneficiaries (owner_id);

-- ----------------------------------------------------------------------------
-- 3. Transferencias
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  mtcn text not null unique check (mtcn ~ '^\d{10}$'),
  direction text not null default 'out' check (direction in ('out', 'in')),
  sender_id uuid references auth.users (id) on delete set null,
  receiver_user_id uuid references auth.users (id) on delete set null,
  sender_name text not null,
  sender_country text not null,
  sender_currency text not null,
  sender_phone text,
  sender_document text,
  beneficiary_id uuid references public.beneficiaries (id) on delete set null,
  beneficiary_name text not null,
  beneficiary_country text not null,
  beneficiary_city text,
  beneficiary_currency text not null,
  delivery_method text not null check (delivery_method in ('cash', 'bank', 'wallet')),
  payment_method text check (payment_method in ('card', 'bank_transfer')),
  amount_origin numeric(14, 2) not null check (amount_origin > 0),
  fee numeric(14, 2) not null default 0,
  fx_rate numeric(14, 6) not null,
  amount_dest numeric(14, 2) not null,
  total_paid numeric(14, 2) not null,
  status text not null default 'INICIADO'
    check (status in ('INICIADO', 'EN_REVISION_KYC', 'EN_REVISION_CUMPLIMIENTO', 'DISPONIBLE_PARA_COBRO', 'COBRADO', 'CANCELADO')),
  agency_id text,
  channel text check (channel in ('web', 'agent')),
  promo boolean not null default false,
  aml_flags text[],
  refunded boolean not null default false,
  payout jsonb,
  credited_to text,
  sender_kyc_level smallint check (sender_kyc_level between 0 and 2),
  sender_risk text check (sender_risk in ('bajo', 'medio', 'alto')),
  compliance_reason text,
  timeline jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transactions_sender_idx on public.transactions (sender_id);
create index if not exists transactions_status_idx on public.transactions (status);

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Notificaciones
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title_key text not null,
  body_key text not null,
  params jsonb,
  route text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. Sesiones de caja (agentes)
-- ----------------------------------------------------------------------------
create table if not exists public.cash_sessions (
  id text primary key,
  cashier_id uuid references auth.users (id) on delete set null,
  cashier_name text not null,
  terminal text not null default '',
  shift text not null default '',
  opened_at timestamptz not null default now(),
  initial_cash numeric(14, 2) not null default 0,
  inflow numeric(14, 2) not null default 0,
  inflow_count integer not null default 0,
  outflow numeric(14, 2) not null default 0,
  outflow_count integer not null default 0,
  counted jsonb not null default '{}'::jsonb,
  closed boolean not null default false,
  closed_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 6. Bitácora de auditoría (append-only)
-- ----------------------------------------------------------------------------
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  timestamp timestamptz not null default now(),
  user_id text not null default 'u-public',
  user_name text not null default 'Usuario público',
  ip text not null default '',
  action text not null,
  entity text not null default '',
  detail text not null default ''
);
create index if not exists audit_log_timestamp_idx on public.audit_log (timestamp desc);

-- ----------------------------------------------------------------------------
-- Rol del usuario autenticado (evita recursión en políticas RLS)
-- ----------------------------------------------------------------------------
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'anon');
$$;

grant execute on function public.current_app_role() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.beneficiaries enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.audit_log enable row level security;

-- profiles: cada usuario ve/edita su propio perfil; el rol no puede auto-escalarse.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_app_role() in ('agent', 'compliance'));

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and role = 'client');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_app_role());

-- beneficiaries: el cliente gestiona los suyos; personal autorizado puede leer.
drop policy if exists "beneficiaries_owner_all" on public.beneficiaries;
create policy "beneficiaries_owner_all" on public.beneficiaries
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "beneficiaries_staff_read" on public.beneficiaries;
create policy "beneficiaries_staff_read" on public.beneficiaries
  for select to authenticated
  using (public.current_app_role() in ('agent', 'compliance'));

-- transactions: el cliente ve/crea las suyas; agente y cumplimiento leen y actualizan.
drop policy if exists "transactions_owner_select" on public.transactions;
create policy "transactions_owner_select" on public.transactions
  for select to authenticated
  using (sender_id = auth.uid() or receiver_user_id = auth.uid());

drop policy if exists "transactions_staff_select" on public.transactions;
create policy "transactions_staff_select" on public.transactions
  for select to authenticated
  using (public.current_app_role() in ('agent', 'compliance'));

drop policy if exists "transactions_owner_insert" on public.transactions;
create policy "transactions_owner_insert" on public.transactions
  for insert to authenticated
  with check (sender_id = auth.uid() or public.current_app_role() in ('agent', 'compliance'));

drop policy if exists "transactions_staff_update" on public.transactions;
create policy "transactions_staff_update" on public.transactions
  for update to authenticated
  using (public.current_app_role() in ('agent', 'compliance'))
  with check (public.current_app_role() in ('agent', 'compliance'));

-- notifications: cada usuario gestiona las suyas; el personal puede insertar.
drop policy if exists "notifications_owner_all" on public.notifications;
create policy "notifications_owner_all" on public.notifications
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "notifications_staff_insert" on public.notifications;
create policy "notifications_staff_insert" on public.notifications
  for insert to authenticated
  with check (public.current_app_role() in ('agent', 'compliance'));

-- cash_sessions: solo personal de caja/cumplimiento.
drop policy if exists "cash_sessions_staff_all" on public.cash_sessions;
create policy "cash_sessions_staff_all" on public.cash_sessions
  for all to authenticated
  using (public.current_app_role() in ('agent', 'compliance'))
  with check (public.current_app_role() in ('agent', 'compliance'));

-- audit_log: inserción autenticada; lectura propia o para cumplimiento.
drop policy if exists "audit_insert_authenticated" on public.audit_log;
create policy "audit_insert_authenticated" on public.audit_log
  for insert to authenticated
  with check (true);

drop policy if exists "audit_select_own_or_compliance" on public.audit_log;
create policy "audit_select_own_or_compliance" on public.audit_log
  for select to authenticated
  using (user_id = auth.uid()::text or public.current_app_role() = 'compliance');

-- ----------------------------------------------------------------------------
-- Rastreo público enmascarado por MTCN (RF-10) — sin exponer datos personales
-- ----------------------------------------------------------------------------
create or replace function public.track_transfer(p_mtcn text)
returns table (
  mtcn text,
  status text,
  masked_sender text,
  masked_beneficiary text,
  amount_masked boolean,
  delivery_method text,
  origin_country text,
  dest_country text,
  timeline jsonb,
  created_at timestamptz,
  refunded boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    t.mtcn,
    t.status,
    public.mask_name(t.sender_name),
    public.mask_name(t.beneficiary_name),
    true,
    t.delivery_method,
    t.sender_country,
    t.beneficiary_country,
    t.timeline,
    t.created_at,
    t.refunded
  from public.transactions t
  where t.mtcn = regexp_replace(coalesce(p_mtcn, ''), '\D', '', 'g')
  limit 1;
$$;

revoke all on function public.track_transfer(text) from public;
grant execute on function public.track_transfer(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Permisos base (RLS filtra las filas)
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.beneficiaries to authenticated;
grant select, insert, update on public.transactions to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.cash_sessions to authenticated;
grant select, insert on public.audit_log to authenticated;
grant select, insert, update on public.profiles to authenticated;

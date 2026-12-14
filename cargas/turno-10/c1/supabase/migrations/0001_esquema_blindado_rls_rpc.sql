-- =============================================================================
--  ALEYA · MIGRACIÓN 0001 · ESQUEMA BLINDADO (RLS + RPC + HMAC + RATE LIMIT)
-- =============================================================================
--  Cómo aplicarla: Supabase > SQL Editor > pegar TODO este archivo > Run.
--  Es idempotente en lo posible (IF NOT EXISTS / ON CONFLICT / DROP POLICY IF
--  EXISTS), pero está pensada para un proyecto NUEVO.
--
--  Principios:
--   1. Solo Riohacha y Armenia: CHECK (ciudad IN ('Riohacha','Armenia')).
--   2. Ningún dato personal es legible por `anon`. El catálogo público sale de
--      una RPC que devuelve SOLO columnas públicas.
--   3. Las escrituras sensibles (solicitudes, escudo, estados, actas) pasan
--      por RPC SECURITY DEFINER con validación y límites de tasa.
--   4. El Escudo anti-maltrato vive en el esquema `private` (no expuesto por
--      la API). Los identificadores se guardan como HMAC-SHA256 con un secreto
--      aleatorio de 32 bytes que nunca sale de la base de datos.
--   5. Todas las funciones SECURITY DEFINER fijan `search_path = ''` y usan
--      nombres calificados (defensa contra secuestro de search_path).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- 0. ESQUEMA PRIVADO Y SECRETOS
-- -----------------------------------------------------------------------------
create schema if not exists private;
-- Las políticas RLS llaman funciones de `private`, por eso los roles necesitan
-- USAGE del esquema; las TABLAS de `private` quedan sin privilegios (abajo).
grant usage on schema private to anon, authenticated;

create table if not exists private.app_secrets (
  name       text primary key,
  value      text not null,
  created_at timestamptz not null default now()
);

insert into private.app_secrets (name, value)
values
  ('shield_pepper', encode(extensions.gen_random_bytes(32), 'hex')),
  ('ip_pepper',     encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

create table if not exists private.rate_limit_events (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  key_hash   text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_events_lookup on private.rate_limit_events (bucket, key_hash, created_at desc);

create table if not exists private.security_hash_alerts (
  id              uuid primary key default gen_random_uuid(),
  identifier_hmac text not null,
  id_type         text not null check (id_type in ('TEL', 'CC')),
  severity        text not null check (severity in ('ALTA_MALTRATO_ABANDONO', 'INTENTO_REPRODUCCION_COMERCIAL', 'MEDIA_INCUMPLIMIENTO_SEGUIMIENTO')),
  ciudad_origen   text not null check (ciudad_origen in ('Riohacha', 'Armenia')),
  reported_by_org uuid,
  reported_by     uuid,
  application_id  uuid,
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default (now() + interval '5 years'),
  unique (identifier_hmac, reported_by_org)
);
create index if not exists security_hash_alerts_hmac on private.security_hash_alerts (identifier_hmac);

create table if not exists private.shield_query_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null,
  matched    boolean not null,
  created_at timestamptz not null default now()
);

create table if not exists private.system_heartbeat (
  id        int primary key default 1 check (id = 1),
  last_ping timestamptz not null default now(),
  pings     bigint not null default 0
);
insert into private.system_heartbeat (id) values (1) on conflict (id) do nothing;

revoke all on all tables in schema private from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 1. TABLAS DEL DOMINIO
-- -----------------------------------------------------------------------------
create table if not exists public.organizations (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 3 and 80),
  type             text not null check (type in ('FUNDACION', 'HOGAR_DE_PASO', 'VETERINARIA', 'RESCATISTA_INDEPENDIENTE')),
  tier             text not null default 'PENDIENTE' check (tier in ('PENDIENTE', 'VERIFICADO_BASICO', 'VERIFICADO_ALIADO')),
  ciudad           text not null check (ciudad in ('Riohacha', 'Armenia')),
  whatsapp         text not null check (whatsapp ~ '^3[0-9]{9}$'),
  donation_channel text check (char_length(donation_channel) <= 120),
  public_story     text check (char_length(public_story) <= 400),
  created_at       timestamptz not null default now()
);

create table if not exists public.members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null check (role in ('ADMIN', 'CURADOR', 'ORG_EDITOR')),
  org_id     uuid references public.organizations (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint members_org_required check ((role = 'ORG_EDITOR') = (org_id is not null))
);

create table if not exists public.pets (
  -- El id lo genera el celular (UUID v4): reintentar la subida offline nunca duplica.
  id                         uuid primary key,
  org_id                     uuid not null references public.organizations (id) on delete cascade,
  name                       text not null check (char_length(name) between 2 and 40),
  species                    text not null check (species in ('PERRO', 'GATO')),
  sex                        text not null check (sex in ('MACHO', 'HEMBRA')),
  size                       text not null check (size in ('PEQUENO', 'MEDIANO', 'GRANDE')),
  age_months                 int not null check (age_months between 0 and 300),
  status                     text not null default 'DISPONIBLE_ADOPCION'
                               check (status in ('DISPONIBLE_ADOPCION', 'EN_RECUPERACION_APADRINABLE', 'URGENTE_HOGAR_PASO', 'EN_PROCESO', 'ADOPTADO')),
  ciudad                     text not null check (ciudad in ('Riohacha', 'Armenia')),
  is_sterilized              boolean not null default false,
  is_vaccinated              boolean not null default false,
  special_condition          text check (char_length(special_condition) <= 300),
  story                      text not null check (char_length(story) between 10 and 600),
  photo_paths                text[] not null default '{}' check (cardinality(photo_paths) <= 3),
  lqip                       text check (char_length(lqip) <= 2000 and lqip like 'data:image/%'),
  requires_enclosed_yard     boolean not null default false,
  accepts_remote_sponsorship boolean not null default true,
  vec_e smallint not null check (vec_e between 1 and 5),
  vec_s smallint not null check (vec_s between 1 and 5),
  vec_t smallint not null check (vec_t between 1 and 5),
  vec_f smallint not null check (vec_f between 1 and 5),
  vec_c smallint not null check (vec_c between 1 and 5),
  quick_tags                 text[] not null default '{}' check (cardinality(quick_tags) <= 20),
  published                  boolean not null default true,
  created_by                 uuid default auth.uid() references auth.users (id) on delete set null,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);
create index if not exists pets_catalog on public.pets (ciudad, status) where published;
create index if not exists pets_org on public.pets (org_id);

create table if not exists public.applications (
  id                      uuid primary key,
  pet_id                  uuid not null references public.pets (id) on delete cascade,
  type                    text not null check (type in ('ADOPCION', 'HOGAR_DE_PASO', 'APADRINAMIENTO')),
  status                  text not null check (status in ('FILTRO_VERDE', 'FILTRO_AMARILLO', 'FILTRO_ROJO', 'CONTACTADO', 'APROBADO', 'DESCARTADO')),
  applicant_name          text not null check (char_length(applicant_name) between 2 and 60),
  applicant_whatsapp      text not null check (applicant_whatsapp ~ '^3[0-9]{9}$'),
  whatsapp_hmac           text not null,
  applicant_city          text not null check (applicant_city in ('Riohacha', 'Armenia')),
  housing_type            text not null check (housing_type in ('APARTAMENTO', 'CASA', 'CASA_CON_PATIO')),
  is_rented               boolean not null,
  has_landlord_permission boolean not null,
  has_safety_nets         boolean not null,
  answers                 jsonb not null check (jsonb_typeof(answers) = 'object'),
  test_version            text not null check (char_length(test_version) <= 40),
  client_score            smallint check (client_score between 0 and 100),
  shield_flag             boolean not null default false,
  shield_severity         text,
  notes                   text check (char_length(notes) <= 500),
  consent_version         text not null check (char_length(consent_version) <= 40),
  consent_at              timestamptz not null default now(),
  ip_hmac                 text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index if not exists applications_pet on public.applications (pet_id, created_at desc);
create index if not exists applications_tel on public.applications (whatsapp_hmac, created_at desc);

create table if not exists public.adoption_contracts (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid references public.applications (id) on delete set null,
  pet_id          uuid not null references public.pets (id) on delete cascade,
  org_id          uuid not null references public.organizations (id) on delete cascade,
  contract_number text not null unique check (contract_number ~ '^ACTA-(RIO|ARM)-[0-9]{8}-[0-9A-F]{4}$'),
  document_sha256 text not null check (document_sha256 ~ '^[0-9a-f]{64}$'),
  signer_name     text not null check (char_length(signer_name) between 2 and 80),
  signed_at       timestamptz not null default now(),
  registered_by   uuid default auth.uid()
);

create table if not exists public.followups (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  milestone      text not null check (milestone in ('DIA_3', 'DIA_15', 'DIA_30', 'DIA_90')),
  note           text check (char_length(note) <= 500),
  recorded_by    uuid default auth.uid(),
  recorded_at    timestamptz not null default now(),
  unique (application_id, milestone)
);

-- -----------------------------------------------------------------------------
-- 2. FUNCIONES AUXILIARES PRIVADAS
-- -----------------------------------------------------------------------------
create or replace function private.app_role()
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.members m where m.user_id = auth.uid();
$$;

create or replace function private.is_curator()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select m.role in ('ADMIN', 'CURADOR') from public.members m where m.user_id = auth.uid()), false);
$$;

create or replace function private.user_org()
returns uuid language sql stable security definer set search_path = '' as $$
  select m.org_id from public.members m where m.user_id = auth.uid();
$$;

create or replace function private.can_manage_org(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_curator() or (p_org is not null and p_org = private.user_org());
$$;

create or replace function private.is_verified_actor()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_curator() or exists (
    select 1 from public.members m join public.organizations o on o.id = m.org_id
    where m.user_id = auth.uid() and o.tier <> 'PENDIENTE'
  );
$$;

create or replace function private.normalize_identifier(p_raw text, p_type text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  v text := regexp_replace(coalesce(p_raw, ''), '[^0-9]', '', 'g');
begin
  if p_type = 'TEL' then
    if char_length(v) = 12 and left(v, 2) = '57' then v := substr(v, 3); end if;
    if char_length(v) = 14 and left(v, 4) = '0057' then v := substr(v, 5); end if;
    return case when v ~ '^3[0-9]{9}$' then v else null end;
  elsif p_type = 'CC' then
    v := regexp_replace(v, '^0+', '');
    return case when v ~ '^[0-9]{5,10}$' then v else null end;
  end if;
  return null;
end;
$$;

create or replace function private.hmac_identifier(p_type text, p_normalized text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.hmac(p_type || ':' || p_normalized, (select s.value from private.app_secrets s where s.name = 'shield_pepper'), 'sha256'),
    'hex');
$$;

create or replace function private.request_ip_hmac()
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_headers json;
  v_ip text;
begin
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  v_ip := coalesce(v_headers ->> 'cf-connecting-ip', split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1));
  if v_ip is null or btrim(v_ip) = '' then return null; end if;
  return encode(extensions.hmac(btrim(v_ip), (select s.value from private.app_secrets s where s.name = 'ip_pepper'), 'sha256'), 'hex');
end;
$$;

-- Lanza RATE_LIMIT si `p_key` superó `p_max` eventos en `p_window`; si no, registra el evento.
create or replace function private.check_rate_limit(p_bucket text, p_key text, p_max int, p_window interval)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count int;
begin
  if p_key is null then return; end if;
  perform pg_advisory_xact_lock(hashtext(p_bucket || ':' || p_key));
  select count(*) into v_count from private.rate_limit_events e
   where e.bucket = p_bucket and e.key_hash = p_key and e.created_at > now() - p_window;
  if v_count >= p_max then
    raise exception 'RATE_LIMIT' using errcode = 'P0001', hint = 'Demasiadas solicitudes; intenta más tarde.';
  end if;
  insert into private.rate_limit_events (bucket, key_hash) values (p_bucket, p_key);
end;
$$;

-- Retención mínima (Ley 1581: los datos se conservan solo lo necesario).
create or replace function private.purge_expired_data()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.applications a where a.status = 'DESCARTADO' and a.updated_at < now() - interval '180 days';
  delete from public.applications a where a.status in ('FILTRO_ROJO', 'FILTRO_AMARILLO', 'FILTRO_VERDE') and a.created_at < now() - interval '365 days';
  delete from private.rate_limit_events e where e.created_at < now() - interval '2 days';
  delete from private.shield_query_log l where l.created_at < now() - interval '365 days';
  delete from private.security_hash_alerts h where h.expires_at < now();
end;
$$;

-- Fuerza la ciudad de la mascota = ciudad de su organización (sin errores de digitación).
create or replace function private.pets_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select o.ciudad into new.ciudad from public.organizations o where o.id = new.org_id;
  if new.ciudad is null then raise exception 'ORGANIZACION_INEXISTENTE'; end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists pets_before_write on public.pets;
create trigger pets_before_write before insert or update on public.pets
for each row execute function private.pets_before_write();

-- -----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.organizations      enable row level security;
alter table public.members            enable row level security;
alter table public.pets               enable row level security;
alter table public.applications       enable row level security;
alter table public.adoption_contracts enable row level security;
alter table public.followups          enable row level security;

-- `anon` no lee NI escribe ninguna tabla directamente: todo lo público sale por RPC.
revoke all on public.organizations, public.members, public.pets, public.applications, public.adoption_contracts, public.followups from anon;
-- Las escrituras de estas tablas solo ocurren vía RPC (SECURITY DEFINER).
revoke insert, update, delete on public.applications, public.adoption_contracts, public.followups, public.members from authenticated;

drop policy if exists org_select on public.organizations;
create policy org_select on public.organizations for select to authenticated
  using (private.is_curator() or id = private.user_org());
drop policy if exists org_insert on public.organizations;
create policy org_insert on public.organizations for insert to authenticated
  with check (private.is_curator());
drop policy if exists org_update on public.organizations;
create policy org_update on public.organizations for update to authenticated
  using (private.is_curator()) with check (private.is_curator());

drop policy if exists members_select_self on public.members;
create policy members_select_self on public.members for select to authenticated
  using (user_id = auth.uid() or private.app_role() = 'ADMIN');

drop policy if exists pets_select on public.pets;
create policy pets_select on public.pets for select to authenticated
  using (private.can_manage_org(org_id));
drop policy if exists pets_insert on public.pets;
create policy pets_insert on public.pets for insert to authenticated
  with check (private.can_manage_org(org_id));
drop policy if exists pets_update on public.pets;
create policy pets_update on public.pets for update to authenticated
  using (private.can_manage_org(org_id)) with check (private.can_manage_org(org_id));
drop policy if exists pets_delete on public.pets;
create policy pets_delete on public.pets for delete to authenticated
  using (private.can_manage_org(org_id));

drop policy if exists applications_select on public.applications;
create policy applications_select on public.applications for select to authenticated
  using (exists (select 1 from public.pets p where p.id = pet_id and private.can_manage_org(p.org_id)));

drop policy if exists contracts_select on public.adoption_contracts;
create policy contracts_select on public.adoption_contracts for select to authenticated
  using (private.can_manage_org(org_id));

drop policy if exists followups_select on public.followups;
create policy followups_select on public.followups for select to authenticated
  using (exists (
    select 1 from public.applications a join public.pets p on p.id = a.pet_id
    where a.id = application_id and private.can_manage_org(p.org_id)
  ));

-- -----------------------------------------------------------------------------
-- 4. RPC PÚBLICAS
-- -----------------------------------------------------------------------------

-- 4.1 Catálogo público: SOLO columnas públicas, solo organizaciones verificadas.
create or replace function public.get_catalog()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_to_json(c) order by c.created_at desc), '[]'::jsonb)
  from (
    select p.id, p.name, p.species, p.sex, p.size, p.age_months, p.status, p.ciudad,
           p.org_id, o.name as org_name, true as org_verified,
           o.whatsapp as org_whatsapp, o.donation_channel,
           p.is_sterilized, p.is_vaccinated, p.special_condition, p.story, p.photo_paths, p.lqip,
           p.requires_enclosed_yard, p.accepts_remote_sponsorship,
           p.vec_e, p.vec_s, p.vec_t, p.vec_f, p.vec_c, p.created_at
    from public.pets p
    join public.organizations o on o.id = p.org_id
    where p.published and o.tier <> 'PENDIENTE' and p.status <> 'ADOPTADO'
    order by p.created_at desc
    limit 500
  ) c;
$$;

-- 4.2 Solicitud de adopción / hogar de paso / apadrinamiento (anónima, blindada).
create or replace function public.submit_application(p_payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id      uuid;
  v_pet     uuid;
  v_tel     text;
  v_tel_h   text;
  v_ip_h    text;
  v_status  text;
  v_flag    boolean := false;
  v_sev     text;
  v_key     text;
  v_val     text;
  v_count   int := 0;
begin
  -- Campo trampa: los bots lo llenan. Respondemos "ok" sin guardar nada.
  if coalesce(p_payload ->> 'website', '') <> '' then
    return jsonb_build_object('ok', true, 'id', p_payload ->> 'id');
  end if;

  begin
    v_id  := (p_payload ->> 'id')::uuid;
    v_pet := (p_payload ->> 'pet_id')::uuid;
  exception when others then
    raise exception 'INVALID_PAYLOAD' using errcode = 'P0001';
  end;

  if not exists (
    select 1 from public.pets p join public.organizations o on o.id = p.org_id
    where p.id = v_pet and p.published and o.tier <> 'PENDIENTE' and p.status <> 'ADOPTADO'
  ) then
    raise exception 'PET_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  v_tel := private.normalize_identifier(p_payload ->> 'applicant_whatsapp', 'TEL');
  if v_tel is null then raise exception 'INVALID_PHONE' using errcode = 'P0001'; end if;

  if jsonb_typeof(p_payload -> 'answers') <> 'object' then raise exception 'INVALID_ANSWERS' using errcode = 'P0001'; end if;
  for v_key, v_val in select * from jsonb_each_text(p_payload -> 'answers') loop
    v_count := v_count + 1;
    if v_key !~ '^q[1-7]_[a-z_]{3,40}$' or v_val !~ '^q[1-7]_[a-d]$' or v_count > 7 then
      raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
    end if;
  end loop;

  -- Límites de tasa (anti-spam sin captcha comercial).
  v_tel_h := private.hmac_identifier('TEL', v_tel);
  v_ip_h  := private.request_ip_hmac();
  perform private.check_rate_limit('APP_GLOBAL', 'all', 600, interval '24 hours');
  perform private.check_rate_limit('APP_TEL', v_tel_h, 3, interval '24 hours');
  perform private.check_rate_limit('APP_IP', v_ip_h, 10, interval '1 hour');
  perform private.check_rate_limit('APP_PET', v_pet::text, 40, interval '24 hours');

  -- Escudo comunitario: verificación silenciosa (el solicitante nunca lo ve).
  select true, h.severity into v_flag, v_sev
  from private.security_hash_alerts h
  where h.identifier_hmac = v_tel_h and h.expires_at > now()
  order by case h.severity when 'ALTA_MALTRATO_ABANDONO' then 1 when 'INTENTO_REPRODUCCION_COMERCIAL' then 2 else 3 end
  limit 1;
  v_flag := coalesce(v_flag, false);

  v_status := case
    when v_flag then 'FILTRO_ROJO'
    when p_payload ->> 'client_status' in ('FILTRO_VERDE', 'FILTRO_AMARILLO', 'FILTRO_ROJO') then p_payload ->> 'client_status'
    else 'FILTRO_AMARILLO'
  end;

  insert into public.applications (
    id, pet_id, type, status, applicant_name, applicant_whatsapp, whatsapp_hmac, applicant_city,
    housing_type, is_rented, has_landlord_permission, has_safety_nets, answers, test_version,
    client_score, shield_flag, shield_severity, consent_version, ip_hmac
  ) values (
    v_id, v_pet, p_payload ->> 'type', v_status, left(btrim(p_payload ->> 'applicant_name'), 60), v_tel, v_tel_h,
    p_payload ->> 'applicant_city', p_payload ->> 'housing_type',
    coalesce((p_payload ->> 'is_rented')::boolean, false),
    coalesce((p_payload ->> 'has_landlord_permission')::boolean, false),
    coalesce((p_payload ->> 'has_safety_nets')::boolean, false),
    p_payload -> 'answers', left(coalesce(p_payload ->> 'test_version', 'desconocida'), 40),
    least(100, greatest(0, coalesce((p_payload ->> 'client_score')::int, 0))),
    v_flag, v_sev, left(coalesce(p_payload ->> 'consent_version', ''), 40), v_ip_h
  )
  on conflict (id) do nothing;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- 4.3 Escudo: consulta UNO a UNO, solo actores verificados, 20 por hora.
create or replace function public.verify_adopter_hash_secure(p_identifier text, p_type text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_norm text;
  v_hit  record;
begin
  if auth.uid() is null or not private.is_verified_actor() then
    raise exception 'NOT_AUTHORIZED' using errcode = 'P0001';
  end if;
  v_norm := private.normalize_identifier(p_identifier, p_type);
  if v_norm is null then raise exception 'INVALID_IDENTIFIER' using errcode = 'P0001'; end if;

  perform private.check_rate_limit('SHIELD_QUERY', auth.uid()::text, 20, interval '1 hour');

  select h.severity, h.ciudad_origen, h.created_at into v_hit
  from private.security_hash_alerts h
  where h.identifier_hmac = private.hmac_identifier(p_type, v_norm) and h.expires_at > now()
  order by case h.severity when 'ALTA_MALTRATO_ABANDONO' then 1 when 'INTENTO_REPRODUCCION_COMERCIAL' then 2 else 3 end
  limit 1;

  insert into private.shield_query_log (user_id, matched) values (auth.uid(), v_hit.severity is not null);

  if v_hit.severity is null then
    return jsonb_build_object('flagged', false);
  end if;
  return jsonb_build_object(
    'flagged', true,
    'severity', v_hit.severity,
    'ciudad_origen', v_hit.ciudad_origen,
    'reported_month', to_char(v_hit.created_at, 'YYYY-MM')
  );
end;
$$;

-- 4.4 Escudo: registrar un caso comprobado (solo actores verificados, 10 por día).
create or replace function public.report_security_alert(
  p_identifier text, p_type text, p_severity text, p_application_id uuid default null, p_ciudad text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_norm   text;
  v_org    uuid := private.user_org();
  v_ciudad text;
begin
  if auth.uid() is null or not private.is_verified_actor() then
    raise exception 'NOT_AUTHORIZED' using errcode = 'P0001';
  end if;
  v_norm := private.normalize_identifier(p_identifier, p_type);
  if v_norm is null then raise exception 'INVALID_IDENTIFIER' using errcode = 'P0001'; end if;
  if p_severity not in ('ALTA_MALTRATO_ABANDONO', 'INTENTO_REPRODUCCION_COMERCIAL', 'MEDIA_INCUMPLIMIENTO_SEGUIMIENTO') then
    raise exception 'INVALID_SEVERITY' using errcode = 'P0001';
  end if;
  perform private.check_rate_limit('SHIELD_REPORT', auth.uid()::text, 10, interval '24 hours');

  select o.ciudad into v_ciudad from public.organizations o where o.id = v_org;
  if v_ciudad is null and p_application_id is not null then
    select p.ciudad into v_ciudad from public.applications a join public.pets p on p.id = a.pet_id where a.id = p_application_id;
  end if;
  v_ciudad := coalesce(v_ciudad, case when p_ciudad in ('Riohacha', 'Armenia') then p_ciudad end);
  if v_ciudad is null then raise exception 'CIUDAD_REQUERIDA' using errcode = 'P0001'; end if;

  insert into private.security_hash_alerts (identifier_hmac, id_type, severity, ciudad_origen, reported_by_org, reported_by, application_id)
  values (private.hmac_identifier(p_type, v_norm), p_type, p_severity, v_ciudad, v_org, auth.uid(), p_application_id)
  on conflict (identifier_hmac, reported_by_org)
  do update set severity = excluded.severity, expires_at = now() + interval '5 years', created_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

-- 4.5 Cambiar estado de una solicitud (solo la organización dueña o curaduría).
create or replace function public.set_application_status(p_application_id uuid, p_status text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_org uuid;
begin
  select p.org_id into v_org from public.applications a join public.pets p on p.id = a.pet_id where a.id = p_application_id;
  if v_org is null or not private.can_manage_org(v_org) then raise exception 'NOT_AUTHORIZED' using errcode = 'P0001'; end if;
  if p_status not in ('FILTRO_VERDE', 'FILTRO_AMARILLO', 'FILTRO_ROJO', 'CONTACTADO', 'APROBADO', 'DESCARTADO') then
    raise exception 'INVALID_STATUS' using errcode = 'P0001';
  end if;
  update public.applications
     set status = p_status, notes = coalesce(left(p_note, 500), notes), updated_at = now()
   where id = p_application_id;
end;
$$;

-- 4.6 Registrar la huella SHA-256 de un acta firmada (no su contenido).
create or replace function public.register_contract(
  p_application_id uuid, p_pet_id uuid, p_contract_number text, p_document_sha256 text, p_signer_name text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_org uuid;
  v_id  uuid;
begin
  select p.org_id into v_org from public.pets p where p.id = p_pet_id;
  if v_org is null or not private.can_manage_org(v_org) then raise exception 'NOT_AUTHORIZED' using errcode = 'P0001'; end if;
  if p_application_id is not null and not exists (select 1 from public.applications a where a.id = p_application_id and a.pet_id = p_pet_id) then
    raise exception 'APPLICATION_MISMATCH' using errcode = 'P0001';
  end if;

  insert into public.adoption_contracts (application_id, pet_id, org_id, contract_number, document_sha256, signer_name)
  values (p_application_id, p_pet_id, v_org, p_contract_number, lower(p_document_sha256), left(btrim(p_signer_name), 80))
  returning id into v_id;

  if p_application_id is not null then
    update public.applications set status = 'APROBADO', updated_at = now() where id = p_application_id;
  end if;
  update public.pets set status = 'ADOPTADO' where id = p_pet_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- 4.7 Marcar un hito 3-3-3 recibido.
create or replace function public.record_followup(p_application_id uuid, p_milestone text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_org uuid;
begin
  select p.org_id into v_org from public.applications a join public.pets p on p.id = a.pet_id where a.id = p_application_id;
  if v_org is null or not private.can_manage_org(v_org) then raise exception 'NOT_AUTHORIZED' using errcode = 'P0001'; end if;
  insert into public.followups (application_id, milestone, note)
  values (p_application_id, p_milestone, left(p_note, 500))
  on conflict (application_id, milestone) do nothing;
end;
$$;

-- 4.8 Quién soy (para la interfaz).
create or replace function public.my_membership()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'user_id', m.user_id, 'role', m.role, 'org_id', m.org_id,
    'org_name', o.name, 'org_verified', coalesce(o.tier <> 'PENDIENTE', m.role in ('ADMIN', 'CURADOR')))
  from public.members m left join public.organizations o on o.id = m.org_id
  where m.user_id = auth.uid();
$$;

-- 4.9 Latido anti-pausa (GitHub Action cada ≤5 días) + limpieza de retención.
create or replace function public.heartbeat()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_last timestamptz;
begin
  update private.system_heartbeat
     set last_ping = now(), pings = pings + 1
   where id = 1 and last_ping < now() - interval '1 minute'
  returning last_ping into v_last;
  if v_last is not null then
    perform private.purge_expired_data();
  end if;
  return jsonb_build_object('ok', true, 'at', now());
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. PERMISOS DE EJECUCIÓN (mínimo privilegio)
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;

-- Funciones auxiliares que las políticas RLS necesitan evaluar.
grant execute on function private.app_role(), private.is_curator(), private.user_org(), private.can_manage_org(uuid) to authenticated;

grant execute on function public.get_catalog() to anon, authenticated;
grant execute on function public.submit_application(jsonb) to anon, authenticated;
grant execute on function public.heartbeat() to anon, authenticated;
grant execute on function public.verify_adopter_hash_secure(text, text) to authenticated;
grant execute on function public.report_security_alert(text, text, text, uuid, text) to authenticated;
grant execute on function public.set_application_status(uuid, text, text) to authenticated;
grant execute on function public.register_contract(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.record_followup(uuid, text, text) to authenticated;
grant execute on function public.my_membership() to authenticated;

-- -----------------------------------------------------------------------------
-- 6. ALMACENAMIENTO DE FOTOS (bucket público de solo lectura por URL)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pet-photos', 'pet-photos', true, 65536, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 65536, allowed_mime_types = array['image/webp', 'image/jpeg'];

-- NO se crea política SELECT: el bucket público sirve archivos por URL, pero
-- nadie puede LISTAR el bucket por la API (el código anterior lo permitía).
drop policy if exists pet_photos_insert on storage.objects;
create policy pet_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] in ('riohacha', 'armenia')
    and private.app_role() is not null
  );

drop policy if exists pet_photos_delete on storage.objects;
create policy pet_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pet-photos' and (owner = auth.uid() or private.is_curator()));

-- Fin de la migración 0001.

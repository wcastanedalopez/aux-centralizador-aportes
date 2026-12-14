-- =============================================================================
--  ALEYA · PAQUETE DE DEMO · aplicar-demo.sql
--  ⚠️ SOLO en el proyecto de Supabase "aleya-demo" (datos ficticios). Nunca en otro.
--  ARCHIVO GENERADO por scripts/generar-paquete-demo.mjs (npm run demo:paquete).
--  No lo edites en el repositorio: edita las migraciones o el snippet y regenera.
-- =============================================================================
--  Qué hace, en UNA sola transacción (si algo falla, no queda nada a medias):
--    0. Guarda: si la base tiene alguna organización cuyo nombre NO empieza por
--       "[DEMO]", se detiene con NO_ES_PROYECTO_DEMO y no toca nada.
--    1. Aplica las migraciones 0001_esquema_blindado_rls_rpc.sql, 0002_integridad_triaje.sql, 0003_evidencia_y_retencion.sql, 0004_rate_limit_marcadores.sql, 0005_escudo_por_organizacion.sql, 0006_solo_apadrinar_bienestar.sql, en orden.
--    2. Carga los datos ficticios (supabase/snippets/02_demo_datos_ficticios.sql):
--       3 organizaciones [DEMO], 9 animales, 3 solicitudes y los roles de las
--       cuentas de prueba. WhatsApp con prefijo 399 (no asignado en Colombia).
--  Es re-ejecutable: correrlo otra vez no duplica nada.
--
--  Antes de ejecutarlo (docs/DEMO-CHECKLIST.md):
--    a) Crea las 3 cuentas en Authentication > Users (curaduría, fundación
--       verificada y fundación pendiente). El adoptante NO tiene cuenta.
--    b) Cambia SOLO los 3 correos del bloque "CUENTAS DE PRUEBA" de abajo.
--
--  Cómo ejecutarlo:
--    · SQL Editor de aleya-demo → pega TODO el archivo → Run.
--    · o con psql:  psql "$SUPABASE_DEMO_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo/aplicar-demo.sql
--
--  Resultado esperado (última consulta): organizaciones = 3 · animales_en_catalogo = 8 ·
--  cuentas_con_rol = 3 · solicitudes "Ana Ficticia → FILTRO_AMARILLO · Laura Ficticia →
--  FILTRO_VERDE · Pedro Ficticio → FILTRO_ROJO" · escudo_compartido = false.
--  (Pedro tiene banderas de bienestar: su solicitud es de APADRINAMIENTO, DOM-02.)
--  Errores con nombre:
--    NO_ES_PROYECTO_DEMO → estás en el proyecto equivocado: DETENTE.
--    FALTAN_CUENTAS      → crea primero esas cuentas (paso a) y vuelve a ejecutar.
--  Después: supabase/demo/verificar-demo.sql (esperado: TODO_VERIFICADO · 7/7).
-- =============================================================================

begin;

-- ===================== CUENTAS DE PRUEBA (cámbialas) =========================
-- Usa correos que puedas leer: los códigos de acceso llegan ahí. Por ejemplo, alias
-- de tu Gmail: tucorreo+curaduria@gmail.com, tucorreo+fundacion@gmail.com, …
set local aleya_demo.correo_curaduria              = 'curaduria.demo@ejemplo.com';
set local aleya_demo.correo_fundacion_verificada   = 'fundacion.verificada.demo@ejemplo.com';
set local aleya_demo.correo_fundacion_pendiente    = 'fundacion.pendiente.demo@ejemplo.com';
-- =============================================================================

-- 0) Guarda: solo un proyecto vacío o 100 % [DEMO].
do $guarda$
declare
  v_reales boolean := false;
begin
  if to_regclass('public.organizations') is not null then
    execute 'select exists (select 1 from public.organizations o where o.name not like ''[DEMO]%'')' into v_reales;
  end if;
  if v_reales then
    raise exception 'NO_ES_PROYECTO_DEMO: hay organizaciones reales en esta base. Este paquete es solo para el proyecto aleya-demo.';
  end if;
end
$guarda$;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN 0001_esquema_blindado_rls_rpc.sql
-- │ sha256 (LF): a874086ac3d7bb84ec356c474bdb1f0d923b55493184d9c57d212731c2ac2f52
-- └────────────────────────────────────────────────────────────────────────────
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

;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN 0002_integridad_triaje.sql
-- │ sha256 (LF): c44923aad1236e32815543f29fb39d6f5c6d603c2db6b02d2cf925420392959c
-- └────────────────────────────────────────────────────────────────────────────
-- =============================================================================
-- 0002 · INTEGRIDAD DEL TRIAJE  (fase A1 de docs/auditoria/PLAN-DE-ACCION.md)
-- Hallazgos: SEG-01, QA-01, QA-02.
--
-- Qué cambia en public.submit_application:
--   1. Exige EXACTAMENTE una respuesta por cada pregunta vigente (hoy 7).
--   2. Cada clave es una pregunta vigente y cada valor es una opción de ESA pregunta.
--   3. is_rented y has_landlord_permission se DERIVAN de la respuesta de vivienda (q4);
--      los booleanos del payload se ignoran.
--   4. Si alguna respuesta tiene una bandera de severidad BLOQUEO, el estado es FILTRO_ROJO.
--      Si no, se acepta client_status solo si es FILTRO_VERDE, FILTRO_AMARILLO o FILTRO_ROJO
--      (el cliente puede endurecer su estado, nunca suavizar un BLOQUEO); cualquier otro valor → FILTRO_AMARILLO.
--      Si alguna respuesta tiene una bandera de severidad REDIRECCION, el estado no puede ser mejor
--      que FILTRO_AMARILLO: un FILTRO_VERDE del cliente se guarda como FILTRO_AMARILLO (un ROJO sigue ROJO).
--      El Escudo comunitario sigue forzando FILTRO_ROJO.
--   5. client_score se guarda solo como referencia.
--
-- ⚠️ LISTAS GENERADAS DESDE src/data/psychometric-test.json (version "2.0.0-riohacha-armenia").
--    Si la Psicóloga agrega/quita preguntas u opciones, cambia la vivienda de q4 o cambia qué
--    opciones tienen banderas BLOQUEO o REDIRECCION, hay que crear una migración NUEVA (0003_…) que reemplace
--    private.triage_questions / triage_options / triage_blocking_options / triage_redirect_options
--    y el CASE de vivienda.
--    La prueba "A1 · Consistencia" de supabase/tests/red-team-rls.mjs (npm run test:sql) falla
--    mientras el JSON y estas listas no coincidan.
--
-- Re-ejecutable: solo usa create or replace / revoke / grant / comment.
-- No re-valida solicitudes ya guardadas (ver la consulta de auditoría en docs/auditoria/informes/A1.md).
-- =============================================================================

-- Preguntas vigentes del test (ids de psychometric-test.json → questions[].id).
create or replace function private.triage_questions()
returns text[] language sql immutable set search_path = '' as $$
  select array[
    'q1_frustracion_adaptacion',
    'q2_presencia_diaria',
    'q3_imprevisto_veterinario',
    'q4_vivienda_dos_anos',
    'q5_ritmo_de_vida',
    'q6_hogar_convivencia',
    'q7_compromiso_etico'
  ]::text[];
$$;

-- Opciones vigentes (questions[].options[].id). El prefijo "qN" de la opción identifica su pregunta.
create or replace function private.triage_options()
returns text[] language sql immutable set search_path = '' as $$
  select array[
    'q1_a', 'q1_b', 'q1_c', 'q1_d',
    'q2_a', 'q2_b', 'q2_c', 'q2_d',
    'q3_a', 'q3_b', 'q3_c', 'q3_d',
    'q4_a', 'q4_b', 'q4_c', 'q4_d',
    'q5_a', 'q5_b', 'q5_c', 'q5_d',
    'q6_a', 'q6_b', 'q6_c', 'q6_d',
    'q7_a', 'q7_b', 'q7_c', 'q7_d'
  ]::text[];
$$;

-- Opciones con alguna bandera de severidad BLOQUEO:
--   q4_c → SIN_PERMISO_VIVIENDA · q5_d → TENENCIA_AISLADA · q7_c → RECHAZA_SEGUIMIENTO · q7_d → RECHAZA_ESTERILIZACION
create or replace function private.triage_blocking_options()
returns text[] language sql immutable set search_path = '' as $$
  select array['q4_c', 'q5_d', 'q7_c', 'q7_d']::text[];
$$;

-- Opciones con alguna bandera de severidad REDIRECCION (tope: FILTRO_AMARILLO):
--   q1_d → BAJA_TOLERANCIA_CRITICA · q2_d → INESTABILIDAD_HORARIA · q3_d → SIN_CAPACIDAD_SOSTENIMIENTO · q4_d → PROYECCION_MUDANZA_CORTA
create or replace function private.triage_redirect_options()
returns text[] language sql immutable set search_path = '' as $$
  select array['q1_d', 'q2_d', 'q3_d', 'q4_d']::text[];
$$;

revoke execute on function private.triage_questions(), private.triage_options(), private.triage_blocking_options(),
  private.triage_redirect_options()
  from public, anon, authenticated;

-- 4.2 Solicitud de adopción / hogar de paso / apadrinamiento (anónima, blindada) · versión A1.
create or replace function public.submit_application(p_payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id         uuid;
  v_pet        uuid;
  v_tel        text;
  v_tel_h      text;
  v_ip_h       text;
  v_status     text;
  v_flag       boolean := false;
  v_sev        text;
  v_key        text;
  v_val        text;
  v_count      int := 0;
  v_answers    jsonb;
  v_questions  text[] := private.triage_questions();
  v_options    text[] := private.triage_options();
  v_blocking   text[] := private.triage_blocking_options();
  v_redirect   text[] := private.triage_redirect_options();
  v_has_block  boolean := false;
  v_has_redir  boolean := false;
  v_rented     boolean;
  v_permission boolean;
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

  -- Respuestas: una por pregunta vigente, cada una opción de SU pregunta (SEG-01, QA-01).
  v_answers := p_payload -> 'answers';
  if v_answers is null or jsonb_typeof(v_answers) <> 'object' then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_answers) loop
    v_count := v_count + 1;
    if v_val is null
       or not (v_key = any (v_questions))
       or not (v_val = any (v_options))
       or split_part(v_val, '_', 1) <> split_part(v_key, '_', 1) then
      raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
    end if;
    if v_val = any (v_blocking) then v_has_block := true; end if;
    if v_val = any (v_redirect) then v_has_redir := true; end if;
  end loop;
  if v_count <> cardinality(v_questions) then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;

  -- Vivienda derivada SOLO de q4 (QA-02). Igual que psychometric-test.json → q4.options[].housing
  -- (q4_d no declara vivienda: el cliente usa isRented=false, hasLandlordPermission=true).
  case v_answers ->> 'q4_vivienda_dos_anos'
    when 'q4_a' then v_rented := false; v_permission := true;
    when 'q4_b' then v_rented := true;  v_permission := true;
    when 'q4_c' then v_rented := true;  v_permission := false;
    when 'q4_d' then v_rented := false; v_permission := true;
    else raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end case;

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
    when v_flag or v_has_block then 'FILTRO_ROJO'
    -- REDIRECCION: tope en Amarillo (un Verde del cliente baja; un Rojo del cliente se respeta).
    when v_has_redir and p_payload ->> 'client_status' = 'FILTRO_VERDE' then 'FILTRO_AMARILLO'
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
    v_rented,
    v_permission,
    coalesce((p_payload ->> 'has_safety_nets')::boolean, false),
    v_answers, left(coalesce(p_payload ->> 'test_version', 'desconocida'), 40),
    least(100, greatest(0, coalesce((p_payload ->> 'client_score')::int, 0))),
    v_flag, v_sev, left(coalesce(p_payload ->> 'consent_version', ''), 40), v_ip_h
  )
  on conflict (id) do nothing;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.submit_application(jsonb) from public;
grant execute on function public.submit_application(jsonb) to anon, authenticated;

comment on column public.applications.client_score is
  'Solo referencia: puntaje que calculó el navegador del solicitante. No decide el estado (A1 · SEG-01).';

;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN 0003_evidencia_y_retencion.sql
-- │ sha256 (LF): 280b665f30ec002fa48569660dd8b251b42f106f36bfabef4cfd8a63dc7c2a23
-- └────────────────────────────────────────────────────────────────────────────
-- =============================================================================
-- 0003 · EVIDENCIA DEL ACTA Y RETENCIÓN  (fase A2 de docs/auditoria/PLAN-DE-ACCION.md)
-- Hallazgo: SEG-03 (borrar una mascota u organización borraba en cascada las actas firmadas).
--
-- Qué cambia:
--   1. adoption_contracts.pet_id, adoption_contracts.org_id y followups.application_id pasan a
--      ON DELETE RESTRICT: mientras existan actas o seguimientos 3-3-3, NADIE (ni la curaduría)
--      puede borrar la mascota, la organización o la solicitud.
--   2. ORG_EDITOR ya no puede borrar mascotas: se ARCHIVAN con published = false (la política
--      UPDATE existente ya lo permite). Solo la curaduría conserva el borrado real.
--   3. private.purge_expired_data() deja de borrar solicitudes que tengan seguimientos: si no,
--      el RESTRICT haría fallar toda la purga (y con ella el heartbeat).
--      ⚠️ Consecuencia: una solicitud DESCARTADA con seguimiento no se purga nunca (pendiente A4 / CUM-03).
--
-- Requisitos: aplicar DESPUÉS de la 0002. Re-ejecutable (busca las FK por tabla y columna,
-- sin depender de sus nombres; políticas con drop if exists; funciones con create or replace).
-- =============================================================================

-- 1. FK con ON DELETE RESTRICT (se reemplaza la FK existente sea cual sea su nombre).
do $$
declare
  v_fk record;
  v_name text;
begin
  for v_fk in
    select * from (values
      ('public.adoption_contracts'::regclass, 'pet_id',         'public.pets',         'id'),
      ('public.adoption_contracts'::regclass, 'org_id',         'public.organizations','id'),
      ('public.followups'::regclass,          'application_id', 'public.applications', 'id')
    ) as t(tbl, col, ref_tbl, ref_col)
  loop
    for v_name in
      select c.conname
        from pg_constraint c
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
       where c.contype = 'f' and c.conrelid = v_fk.tbl and cardinality(c.conkey) = 1 and a.attname = v_fk.col
    loop
      execute format('alter table %s drop constraint %I', v_fk.tbl, v_name);
    end loop;
    execute format('alter table %s add constraint %I foreign key (%I) references %s (%I) on delete restrict',
                   v_fk.tbl, replace(v_fk.tbl::text, 'public.', '') || '_' || v_fk.col || '_fkey', v_fk.col, v_fk.ref_tbl, v_fk.ref_col);
  end loop;
end;
$$;

-- 2. Borrar mascotas: solo la curaduría. La organización archiva con published = false.
drop policy if exists pets_delete on public.pets;
create policy pets_delete on public.pets for delete to authenticated
  using (private.is_curator());

comment on column public.pets.published is
  'false = ARCHIVADA (no sale en el catálogo; la organización la sigue viendo con sus solicitudes, actas y seguimientos). Reemplaza el borrado (A2 · SEG-03).';

-- 3. Retención mínima (Ley 1581), compatible con el RESTRICT de followups.
create or replace function private.purge_expired_data()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.applications a
   where a.status = 'DESCARTADO' and a.updated_at < now() - interval '180 days'
     and not exists (select 1 from public.followups f where f.application_id = a.id);
  delete from public.applications a
   where a.status in ('FILTRO_ROJO', 'FILTRO_AMARILLO', 'FILTRO_VERDE') and a.created_at < now() - interval '365 days'
     and not exists (select 1 from public.followups f where f.application_id = a.id);
  delete from private.rate_limit_events e where e.created_at < now() - interval '2 days';
  delete from private.shield_query_log l where l.created_at < now() - interval '365 days';
  delete from private.security_hash_alerts h where h.expires_at < now();
end;
$$;

revoke execute on function private.purge_expired_data() from public, anon, authenticated;

;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN 0004_rate_limit_marcadores.sql
-- │ sha256 (LF): 6e8ff4f469505b3eaa2275b432cf62f96ce34b4e6f3d160a851fa523581c9cbe
-- └────────────────────────────────────────────────────────────────────────────
-- =============================================================================
-- 0004 · RATE LIMITS QUE MARCAN EN VEZ DE BLOQUEAR  (fase A3 de docs/auditoria/PLAN-DE-ACCION.md)
-- Hallazgo: SEG-02. Con 40 solicitudes falsas (números rotados, sin verificar) cualquiera agotaba
-- el límite POR MASCOTA y la persona legítima siguiente recibía RATE_LIMIT; con 600 al día, el
-- límite GLOBAL bloqueaba TODA la plataforma 24 h.
--
-- Qué cambia (decisión de Adriana, ver docs/auditoria/informes/A3.md):
--   1. Nueva columna public.applications.spam_suspect (boolean, por defecto false).
--   2. Nueva función private.rate_limit_exceeded(...): registra el evento y DEVUELVE si ya se
--      había superado el límite, sin lanzar error.
--   3. public.submit_application (copia exacta de la 0002, salvo los límites):
--        - APP_TEL (3/24 h) y APP_IP (10/h) SIGUEN BLOQUEANDO con RATE_LIMIT.
--        - APP_PET (40/24 h) y APP_GLOBAL (600/24 h) ya NO bloquean: la solicitud entra con
--          spam_suspect = true y el panel la señala para revisarla con calma.
--   ⚠️ Riesgo aceptado: un ataque distribuido (muchas IP y teléfonos) puede llenar la tabla.
--      Contención: los límites por teléfono e IP, y la revisión de Usage del runbook.
--
-- Requisitos: aplicar DESPUÉS de la 0002 y la 0003, y ANTES de publicar el frontend de A3
-- (el panel pide la columna spam_suspect). Re-ejecutable.
-- =============================================================================

-- 1. Marca de posible spam (la ve la fundación dueña por la política SELECT existente).
alter table public.applications add column if not exists spam_suspect boolean not null default false;
comment on column public.applications.spam_suspect is
  'A3 · SEG-02: true si al entrar se había superado el límite por mascota (40/24 h) o global (600/24 h). No bloquea: avisa.';

-- 2. Límite que marca: registra el evento y devuelve true si YA se había llegado al máximo.
create or replace function private.rate_limit_exceeded(p_bucket text, p_key text, p_max int, p_window interval)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count int;
begin
  if p_key is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext(p_bucket || ':' || p_key));
  select count(*) into v_count from private.rate_limit_events e
   where e.bucket = p_bucket and e.key_hash = p_key and e.created_at > now() - p_window;
  insert into private.rate_limit_events (bucket, key_hash) values (p_bucket, p_key);
  return v_count >= p_max;
end;
$$;
revoke execute on function private.rate_limit_exceeded(text, text, int, interval) from public, anon, authenticated;

-- 3. Postulación: idéntica a la 0002 salvo el bloque "Límites de tasa" y la columna spam_suspect.
create or replace function public.submit_application(p_payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id         uuid;
  v_pet        uuid;
  v_tel        text;
  v_tel_h      text;
  v_ip_h       text;
  v_status     text;
  v_flag       boolean := false;
  v_sev        text;
  v_key        text;
  v_val        text;
  v_count      int := 0;
  v_answers    jsonb;
  v_questions  text[] := private.triage_questions();
  v_options    text[] := private.triage_options();
  v_blocking   text[] := private.triage_blocking_options();
  v_redirect   text[] := private.triage_redirect_options();
  v_has_block  boolean := false;
  v_has_redir  boolean := false;
  v_rented     boolean;
  v_permission boolean;
  v_spam       boolean := false;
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

  -- Respuestas: una por pregunta vigente, cada una opción de SU pregunta (SEG-01, QA-01).
  v_answers := p_payload -> 'answers';
  if v_answers is null or jsonb_typeof(v_answers) <> 'object' then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_answers) loop
    v_count := v_count + 1;
    if v_val is null
       or not (v_key = any (v_questions))
       or not (v_val = any (v_options))
       or split_part(v_val, '_', 1) <> split_part(v_key, '_', 1) then
      raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
    end if;
    if v_val = any (v_blocking) then v_has_block := true; end if;
    if v_val = any (v_redirect) then v_has_redir := true; end if;
  end loop;
  if v_count <> cardinality(v_questions) then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;

  -- Vivienda derivada SOLO de q4 (QA-02). Igual que psychometric-test.json → q4.options[].housing
  -- (q4_d no declara vivienda: el cliente usa isRented=false, hasLandlordPermission=true).
  case v_answers ->> 'q4_vivienda_dos_anos'
    when 'q4_a' then v_rented := false; v_permission := true;
    when 'q4_b' then v_rented := true;  v_permission := true;
    when 'q4_c' then v_rented := true;  v_permission := false;
    when 'q4_d' then v_rented := false; v_permission := true;
    else raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end case;

  -- Límites de tasa (anti-spam sin captcha comercial).
  v_tel_h := private.hmac_identifier('TEL', v_tel);
  v_ip_h  := private.request_ip_hmac();
  -- Bloqueo duro solo por teléfono y por IP (un atacante no puede agotarlos a nombre de otros).
  perform private.check_rate_limit('APP_TEL', v_tel_h, 3, interval '24 hours');
  perform private.check_rate_limit('APP_IP', v_ip_h, 10, interval '1 hour');
  -- A3 · SEG-02: por mascota y global ya NO bloquean (eso dejaba a una persona legítima por fuera):
  -- la solicitud entra y queda marcada como posible spam para que la fundación la revise con calma.
  v_spam := private.rate_limit_exceeded('APP_PET', v_pet::text, 40, interval '24 hours');
  v_spam := private.rate_limit_exceeded('APP_GLOBAL', 'all', 600, interval '24 hours') or v_spam;

  -- Escudo comunitario: verificación silenciosa (el solicitante nunca lo ve).
  select true, h.severity into v_flag, v_sev
  from private.security_hash_alerts h
  where h.identifier_hmac = v_tel_h and h.expires_at > now()
  order by case h.severity when 'ALTA_MALTRATO_ABANDONO' then 1 when 'INTENTO_REPRODUCCION_COMERCIAL' then 2 else 3 end
  limit 1;
  v_flag := coalesce(v_flag, false);

  v_status := case
    when v_flag or v_has_block then 'FILTRO_ROJO'
    -- REDIRECCION: tope en Amarillo (un Verde del cliente baja; un Rojo del cliente se respeta).
    when v_has_redir and p_payload ->> 'client_status' = 'FILTRO_VERDE' then 'FILTRO_AMARILLO'
    when p_payload ->> 'client_status' in ('FILTRO_VERDE', 'FILTRO_AMARILLO', 'FILTRO_ROJO') then p_payload ->> 'client_status'
    else 'FILTRO_AMARILLO'
  end;

  insert into public.applications (
    id, pet_id, type, status, applicant_name, applicant_whatsapp, whatsapp_hmac, applicant_city,
    housing_type, is_rented, has_landlord_permission, has_safety_nets, answers, test_version,
    client_score, shield_flag, shield_severity, consent_version, ip_hmac, spam_suspect
  ) values (
    v_id, v_pet, p_payload ->> 'type', v_status, left(btrim(p_payload ->> 'applicant_name'), 60), v_tel, v_tel_h,
    p_payload ->> 'applicant_city', p_payload ->> 'housing_type',
    v_rented,
    v_permission,
    coalesce((p_payload ->> 'has_safety_nets')::boolean, false),
    v_answers, left(coalesce(p_payload ->> 'test_version', 'desconocida'), 40),
    least(100, greatest(0, coalesce((p_payload ->> 'client_score')::int, 0))),
    v_flag, v_sev, left(coalesce(p_payload ->> 'consent_version', ''), 40), v_ip_h, v_spam
  )
  on conflict (id) do nothing;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.submit_application(jsonb) from public;
grant execute on function public.submit_application(jsonb) to anon, authenticated;

;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN 0005_escudo_por_organizacion.sql
-- │ sha256 (LF): b125cef22acaa7294cbf9505698bff9aa8b68274a537e17bbc321926dfebe8d8
-- └────────────────────────────────────────────────────────────────────────────
-- =============================================================================
-- 0005 · ESCUDO POR ORGANIZACIÓN  (fase A4 de docs/auditoria/PLAN-DE-ACCION.md)
-- Hallazgo: CUM-02. El Escudo comunitario cruzaba los reportes de TODAS las organizaciones
-- (consulta y verificación silenciosa al postular) sin base legal validada, sin derecho de
-- rectificación ni retracto, y sin que el titular lo supiera.
--
-- Qué cambia (decisión de Adriana, ver docs/auditoria/informes/A4.md):
--   1. Nueva tabla private.feature_flags con la bandera 'escudo_compartido' APAGADA.
--   2. Nueva función private.escudo_compartido(): true solo si la bandera está encendida Y
--      TODAS las organizaciones empiezan por "[DEMO]" (la misma guarda del snippet 02).
--      En una base con organizaciones reales la bandera NO surte efecto.
--   3. public.verify_adopter_hash_secure: sin Escudo compartido, cada fundación solo ve SUS
--      reportes; la curaduría (sin organización) solo ve los que ella misma registró.
--      La respuesta agrega 'alcance' ('PROPIO' | 'COMPARTIDO').
--   4. public.submit_application (copia exacta de la 0004, salvo el bloque del Escudo): la
--      verificación silenciosa solo usa los reportes de la organización dueña del animal.
--   report_security_alert no cambia: ya registra con la organización de quien reporta.
--
-- Encender en la demo (solo aleya-demo, datos ficticios):
--   update private.feature_flags set enabled = true, updated_at = now() where name = 'escudo_compartido';
--
-- Requisitos: aplicar DESPUÉS de la 0004. Re-ejecutable (if not exists, on conflict do nothing,
-- create or replace). No borra ni modifica reportes existentes.
-- =============================================================================

-- 1. Banderas de funciones del servidor (no expuestas por la API).
create table if not exists private.feature_flags (
  name       text primary key,
  enabled    boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into private.feature_flags (name, enabled) values ('escudo_compartido', false)
on conflict (name) do nothing;
revoke all on private.feature_flags from public, anon, authenticated;
comment on table private.feature_flags is
  'A4 · Banderas del servidor. escudo_compartido = cruce de reportes entre organizaciones (función en revisión legal; solo surte efecto si todas las organizaciones son [DEMO]).';

-- 2. ¿Hay cruce entre organizaciones? Solo con la bandera Y en un proyecto 100 % [DEMO].
create or replace function private.escudo_compartido()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select f.enabled from private.feature_flags f where f.name = 'escudo_compartido'), false)
     and not exists (select 1 from public.organizations o where o.name not like '[DEMO]%');
$$;
revoke execute on function private.escudo_compartido() from public, anon, authenticated;

-- 3. Consulta del Escudo: UNO a UNO, solo actores verificados, 20 por hora, y por organización.
create or replace function public.verify_adopter_hash_secure(p_identifier text, p_type text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_norm       text;
  v_hit        record;
  v_org        uuid := private.user_org();
  v_compartido boolean := private.escudo_compartido();
  v_alcance    text;
begin
  if auth.uid() is null or not private.is_verified_actor() then
    raise exception 'NOT_AUTHORIZED' using errcode = 'P0001';
  end if;
  v_norm := private.normalize_identifier(p_identifier, p_type);
  if v_norm is null then raise exception 'INVALID_IDENTIFIER' using errcode = 'P0001'; end if;

  perform private.check_rate_limit('SHIELD_QUERY', auth.uid()::text, 20, interval '1 hour');
  v_alcance := case when v_compartido then 'COMPARTIDO' else 'PROPIO' end;

  select h.severity, h.ciudad_origen, h.created_at into v_hit
  from private.security_hash_alerts h
  where h.identifier_hmac = private.hmac_identifier(p_type, v_norm) and h.expires_at > now()
    and (
      v_compartido
      -- Fundación: solo los reportes de SU organización.
      or (v_org is not null and h.reported_by_org = v_org)
      -- Curaduría (sin organización): solo lo que esta misma persona registró.
      or (v_org is null and h.reported_by_org is null and h.reported_by = auth.uid())
    )
  order by case h.severity when 'ALTA_MALTRATO_ABANDONO' then 1 when 'INTENTO_REPRODUCCION_COMERCIAL' then 2 else 3 end
  limit 1;

  insert into private.shield_query_log (user_id, matched) values (auth.uid(), v_hit.severity is not null);

  if v_hit.severity is null then
    return jsonb_build_object('flagged', false, 'alcance', v_alcance);
  end if;
  return jsonb_build_object(
    'flagged', true,
    'severity', v_hit.severity,
    'ciudad_origen', v_hit.ciudad_origen,
    'reported_month', to_char(v_hit.created_at, 'YYYY-MM'),
    'alcance', v_alcance
  );
end;
$$;
revoke execute on function public.verify_adopter_hash_secure(text, text) from public, anon;
grant execute on function public.verify_adopter_hash_secure(text, text) to authenticated;

-- 4. Postulación: idéntica a la 0004 salvo el bloque "Escudo comunitario".
create or replace function public.submit_application(p_payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id         uuid;
  v_pet        uuid;
  v_tel        text;
  v_tel_h      text;
  v_ip_h       text;
  v_status     text;
  v_flag       boolean := false;
  v_sev        text;
  v_key        text;
  v_val        text;
  v_count      int := 0;
  v_answers    jsonb;
  v_questions  text[] := private.triage_questions();
  v_options    text[] := private.triage_options();
  v_blocking   text[] := private.triage_blocking_options();
  v_redirect   text[] := private.triage_redirect_options();
  v_has_block  boolean := false;
  v_has_redir  boolean := false;
  v_rented     boolean;
  v_permission boolean;
  v_spam       boolean := false;
  v_org_pet    uuid;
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

  -- Respuestas: una por pregunta vigente, cada una opción de SU pregunta (SEG-01, QA-01).
  v_answers := p_payload -> 'answers';
  if v_answers is null or jsonb_typeof(v_answers) <> 'object' then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_answers) loop
    v_count := v_count + 1;
    if v_val is null
       or not (v_key = any (v_questions))
       or not (v_val = any (v_options))
       or split_part(v_val, '_', 1) <> split_part(v_key, '_', 1) then
      raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
    end if;
    if v_val = any (v_blocking) then v_has_block := true; end if;
    if v_val = any (v_redirect) then v_has_redir := true; end if;
  end loop;
  if v_count <> cardinality(v_questions) then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;

  -- Vivienda derivada SOLO de q4 (QA-02). Igual que psychometric-test.json → q4.options[].housing
  -- (q4_d no declara vivienda: el cliente usa isRented=false, hasLandlordPermission=true).
  case v_answers ->> 'q4_vivienda_dos_anos'
    when 'q4_a' then v_rented := false; v_permission := true;
    when 'q4_b' then v_rented := true;  v_permission := true;
    when 'q4_c' then v_rented := true;  v_permission := false;
    when 'q4_d' then v_rented := false; v_permission := true;
    else raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end case;

  -- Límites de tasa (anti-spam sin captcha comercial).
  v_tel_h := private.hmac_identifier('TEL', v_tel);
  v_ip_h  := private.request_ip_hmac();
  -- Bloqueo duro solo por teléfono y por IP (un atacante no puede agotarlos a nombre de otros).
  perform private.check_rate_limit('APP_TEL', v_tel_h, 3, interval '24 hours');
  perform private.check_rate_limit('APP_IP', v_ip_h, 10, interval '1 hour');
  -- A3 · SEG-02: por mascota y global ya NO bloquean (eso dejaba a una persona legítima por fuera):
  -- la solicitud entra y queda marcada como posible spam para que la fundación la revise con calma.
  v_spam := private.rate_limit_exceeded('APP_PET', v_pet::text, 40, interval '24 hours');
  v_spam := private.rate_limit_exceeded('APP_GLOBAL', 'all', 600, interval '24 hours') or v_spam;

  -- Escudo comunitario: verificación silenciosa (el solicitante nunca lo ve).
  -- A4 · CUM-02: solo los reportes de la organización dueña del animal, salvo Escudo compartido (demo).
  select p.org_id into v_org_pet from public.pets p where p.id = v_pet;
  select true, h.severity into v_flag, v_sev
  from private.security_hash_alerts h
  where h.identifier_hmac = v_tel_h and h.expires_at > now()
    and (h.reported_by_org = v_org_pet or private.escudo_compartido())
  order by case h.severity when 'ALTA_MALTRATO_ABANDONO' then 1 when 'INTENTO_REPRODUCCION_COMERCIAL' then 2 else 3 end
  limit 1;
  v_flag := coalesce(v_flag, false);

  v_status := case
    when v_flag or v_has_block then 'FILTRO_ROJO'
    -- REDIRECCION: tope en Amarillo (un Verde del cliente baja; un Rojo del cliente se respeta).
    when v_has_redir and p_payload ->> 'client_status' = 'FILTRO_VERDE' then 'FILTRO_AMARILLO'
    when p_payload ->> 'client_status' in ('FILTRO_VERDE', 'FILTRO_AMARILLO', 'FILTRO_ROJO') then p_payload ->> 'client_status'
    else 'FILTRO_AMARILLO'
  end;

  insert into public.applications (
    id, pet_id, type, status, applicant_name, applicant_whatsapp, whatsapp_hmac, applicant_city,
    housing_type, is_rented, has_landlord_permission, has_safety_nets, answers, test_version,
    client_score, shield_flag, shield_severity, consent_version, ip_hmac, spam_suspect
  ) values (
    v_id, v_pet, p_payload ->> 'type', v_status, left(btrim(p_payload ->> 'applicant_name'), 60), v_tel, v_tel_h,
    p_payload ->> 'applicant_city', p_payload ->> 'housing_type',
    v_rented,
    v_permission,
    coalesce((p_payload ->> 'has_safety_nets')::boolean, false),
    v_answers, left(coalesce(p_payload ->> 'test_version', 'desconocida'), 40),
    least(100, greatest(0, coalesce((p_payload ->> 'client_score')::int, 0))),
    v_flag, v_sev, left(coalesce(p_payload ->> 'consent_version', ''), 40), v_ip_h, v_spam
  )
  on conflict (id) do nothing;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.submit_application(jsonb) from public;
grant execute on function public.submit_application(jsonb) to anon, authenticated;

;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ MIGRACIÓN 0006_solo_apadrinar_bienestar.sql
-- │ sha256 (LF): 1df220ca72088120a8073635a2aab512026940eb74c4d0384186b6c20f1610ef
-- └────────────────────────────────────────────────────────────────────────────
-- =============================================================================
-- 0006 · SOLO APADRINAR CON BANDERAS DE BIENESTAR  (sesión S2 · fase A5 · DOM-02)
-- Decisión de la Psicóloga (docs/REGLAS-AUTONOMIA.md): quien tenga una bandera BLOQUEO
-- de BIENESTAR solo puede APADRINAR (ni ADOPCION ni HOGAR_DE_PASO).
--
-- Clasificación de DOM-02 (docs/auditoria/07-dominio-adopcion-psicometria.md):
--   de bienestar → TENENCIA_AISLADA (q5_d) y RECHAZA_ESTERILIZACION (q7_d)
--   de contexto  → SIN_PERMISO_VIVIENDA (q4_c): sin cambios
--   RECHAZA_SEGUIMIENTO (q7_c) es BLOQUEO pero está PENDIENTE PSICÓLOGA: sin cambios.
--
-- Qué cambia:
--   1. Nueva función private.triage_welfare_options(): opciones del test con una bandera
--      de bienestar. Sin permisos para anon/authenticated (como las listas de la 0002).
--   2. public.submit_application (copia exacta de la 0005, salvo el bloque "S2 · DOM-02"):
--      si alguna respuesta es de bienestar y el tipo NO es APADRINAMIENTO → SOLO_APADRINAMIENTO
--      (no guarda nada y no gasta el cupo de los límites de tasa). El triaje no cambia:
--      un apadrinamiento con BLOQUEO sigue entrando en FILTRO_ROJO.
--
-- ⚠️ LISTA GENERADA DESDE src/data/psychometric-test.json + src/lib/tipos-solicitud.ts
--    (BANDERAS_BIENESTAR). Si cambian, crea una migración NUEVA (0007_…) que la reemplace;
--    la prueba "S2 · Consistencia" de npm run test:sql falla mientras no coincidan.
--
-- Requisitos: aplicar DESPUÉS de la 0005. Re-ejecutable (create or replace / revoke / grant).
-- No re-valida solicitudes ya guardadas.
-- =============================================================================

-- 1. Opciones con una bandera BLOQUEO de bienestar (DOM-02):
--      q5_d → TENENCIA_AISLADA · q7_d → RECHAZA_ESTERILIZACION
create or replace function private.triage_welfare_options()
returns text[] language sql immutable set search_path = '' as $$
  select array['q5_d', 'q7_d']::text[];
$$;

revoke execute on function private.triage_welfare_options() from public, anon, authenticated;

-- 2. Postulación: idéntica a la 0005 salvo el bloque "S2 · DOM-02".
create or replace function public.submit_application(p_payload jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id         uuid;
  v_pet        uuid;
  v_tel        text;
  v_tel_h      text;
  v_ip_h       text;
  v_status     text;
  v_flag       boolean := false;
  v_sev        text;
  v_key        text;
  v_val        text;
  v_count      int := 0;
  v_answers    jsonb;
  v_questions  text[] := private.triage_questions();
  v_options    text[] := private.triage_options();
  v_blocking   text[] := private.triage_blocking_options();
  v_redirect   text[] := private.triage_redirect_options();
  v_welfare    text[] := private.triage_welfare_options();
  v_has_block  boolean := false;
  v_has_redir  boolean := false;
  v_has_welf   boolean := false;
  v_rented     boolean;
  v_permission boolean;
  v_spam       boolean := false;
  v_org_pet    uuid;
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

  -- Respuestas: una por pregunta vigente, cada una opción de SU pregunta (SEG-01, QA-01).
  v_answers := p_payload -> 'answers';
  if v_answers is null or jsonb_typeof(v_answers) <> 'object' then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_answers) loop
    v_count := v_count + 1;
    if v_val is null
       or not (v_key = any (v_questions))
       or not (v_val = any (v_options))
       or split_part(v_val, '_', 1) <> split_part(v_key, '_', 1) then
      raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
    end if;
    if v_val = any (v_blocking) then v_has_block := true; end if;
    if v_val = any (v_redirect) then v_has_redir := true; end if;
    if v_val = any (v_welfare) then v_has_welf := true; end if;
  end loop;
  if v_count <> cardinality(v_questions) then
    raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end if;

  -- Vivienda derivada SOLO de q4 (QA-02). Igual que psychometric-test.json → q4.options[].housing
  -- (q4_d no declara vivienda: el cliente usa isRented=false, hasLandlordPermission=true).
  case v_answers ->> 'q4_vivienda_dos_anos'
    when 'q4_a' then v_rented := false; v_permission := true;
    when 'q4_b' then v_rented := true;  v_permission := true;
    when 'q4_c' then v_rented := true;  v_permission := false;
    when 'q4_d' then v_rented := false; v_permission := true;
    else raise exception 'INVALID_ANSWERS' using errcode = 'P0001';
  end case;

  -- S2 · DOM-02: con una bandera BLOQUEO de bienestar solo se puede apadrinar.
  -- Va ANTES de los límites de tasa: un intento rechazado no gasta el cupo del teléfono.
  if v_has_welf and (p_payload ->> 'type') is distinct from 'APADRINAMIENTO' then
    raise exception 'SOLO_APADRINAMIENTO' using errcode = 'P0001';
  end if;

  -- Límites de tasa (anti-spam sin captcha comercial).
  v_tel_h := private.hmac_identifier('TEL', v_tel);
  v_ip_h  := private.request_ip_hmac();
  -- Bloqueo duro solo por teléfono y por IP (un atacante no puede agotarlos a nombre de otros).
  perform private.check_rate_limit('APP_TEL', v_tel_h, 3, interval '24 hours');
  perform private.check_rate_limit('APP_IP', v_ip_h, 10, interval '1 hour');
  -- A3 · SEG-02: por mascota y global ya NO bloquean (eso dejaba a una persona legítima por fuera):
  -- la solicitud entra y queda marcada como posible spam para que la fundación la revise con calma.
  v_spam := private.rate_limit_exceeded('APP_PET', v_pet::text, 40, interval '24 hours');
  v_spam := private.rate_limit_exceeded('APP_GLOBAL', 'all', 600, interval '24 hours') or v_spam;

  -- Escudo comunitario: verificación silenciosa (el solicitante nunca lo ve).
  -- A4 · CUM-02: solo los reportes de la organización dueña del animal, salvo Escudo compartido (demo).
  select p.org_id into v_org_pet from public.pets p where p.id = v_pet;
  select true, h.severity into v_flag, v_sev
  from private.security_hash_alerts h
  where h.identifier_hmac = v_tel_h and h.expires_at > now()
    and (h.reported_by_org = v_org_pet or private.escudo_compartido())
  order by case h.severity when 'ALTA_MALTRATO_ABANDONO' then 1 when 'INTENTO_REPRODUCCION_COMERCIAL' then 2 else 3 end
  limit 1;
  v_flag := coalesce(v_flag, false);

  v_status := case
    when v_flag or v_has_block then 'FILTRO_ROJO'
    -- REDIRECCION: tope en Amarillo (un Verde del cliente baja; un Rojo del cliente se respeta).
    when v_has_redir and p_payload ->> 'client_status' = 'FILTRO_VERDE' then 'FILTRO_AMARILLO'
    when p_payload ->> 'client_status' in ('FILTRO_VERDE', 'FILTRO_AMARILLO', 'FILTRO_ROJO') then p_payload ->> 'client_status'
    else 'FILTRO_AMARILLO'
  end;

  insert into public.applications (
    id, pet_id, type, status, applicant_name, applicant_whatsapp, whatsapp_hmac, applicant_city,
    housing_type, is_rented, has_landlord_permission, has_safety_nets, answers, test_version,
    client_score, shield_flag, shield_severity, consent_version, ip_hmac, spam_suspect
  ) values (
    v_id, v_pet, p_payload ->> 'type', v_status, left(btrim(p_payload ->> 'applicant_name'), 60), v_tel, v_tel_h,
    p_payload ->> 'applicant_city', p_payload ->> 'housing_type',
    v_rented,
    v_permission,
    coalesce((p_payload ->> 'has_safety_nets')::boolean, false),
    v_answers, left(coalesce(p_payload ->> 'test_version', 'desconocida'), 40),
    least(100, greatest(0, coalesce((p_payload ->> 'client_score')::int, 0))),
    v_flag, v_sev, left(coalesce(p_payload ->> 'consent_version', ''), 40), v_ip_h, v_spam
  )
  on conflict (id) do nothing;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke execute on function public.submit_application(jsonb) from public;
grant execute on function public.submit_application(jsonb) to anon, authenticated;

comment on function private.triage_welfare_options() is
  'S2 · DOM-02: opciones del test con una bandera BLOQUEO de bienestar (solo se puede apadrinar).';

;

-- ┌────────────────────────────────────────────────────────────────────────────
-- │ DATOS FICTICIOS · supabase/snippets/02_demo_datos_ficticios.sql
-- └────────────────────────────────────────────────────────────────────────────
-- =============================================================================
--  DATOS FICTICIOS PARA EL PROYECTO SUPABASE DE DEMO (A3)
--  ⚠️ SOLO en el proyecto "aleya-demo". NUNCA en el proyecto de producción.
-- =============================================================================
--  LO MÁS SIMPLE (S1): usa supabase/demo/aplicar-demo.sql, que ya incluye todas
--  las migraciones y este archivo en una sola transacción (docs/DEMO-CHECKLIST.md).
--
--  Uso suelto de este archivo:
--    1) Aplica todas las migraciones (0001 → 0006) en el SQL Editor del proyecto demo.
--    2) Authentication > Users: crea o invita los 3 correos de prueba.
--    3) Cambia SOLO los 3 correos del bloque "CUENTAS DE PRUEBA" y ejecuta
--       TODO este archivo. Es re-ejecutable.
--       (Si existen los ajustes aleya_demo.correo_*, como en aplicar-demo.sql,
--       mandan esos.)
--
--  Guarda: si encuentra una organización cuyo nombre NO empieza por "[DEMO]",
--  se detiene con NO_ES_PROYECTO_DEMO y no escribe nada (protege producción).
--
--  Todo es ficticio:
--    - Organizaciones con el prefijo [DEMO].
--    - WhatsApp con prefijo 399 (no asignado a celulares en Colombia), para
--      que nadie le escriba a una persona real.
--    - Adoptantes inventados.
--
--  Roles de prueba:
--    · Curaduría          → CURADOR (triagea y publica en las 2 ciudades)
--    · Fundación verificada → ORG_EDITOR de "[DEMO] Fundación Huellas del Desierto" (Riohacha)
--    · Fundación pendiente  → ORG_EDITOR de "[DEMO] Rescatista en verificación" (Riohacha, PENDIENTE:
--                             sus animales NO salen en el catálogo)
--    · Adoptante: NO tiene cuenta. Hace el test y se postula desde una ventana
--      privada con un celular ficticio 399…
-- =============================================================================

do $$
declare
  -- ===================== CUENTAS DE PRUEBA (cámbialas) =====================
  c_curaduria  text := coalesce(nullif(current_setting('aleya_demo.correo_curaduria', true), ''), 'curaduria.demo@ejemplo.com');
  c_fund_verif text := coalesce(nullif(current_setting('aleya_demo.correo_fundacion_verificada', true), ''), 'fundacion.verificada.demo@ejemplo.com');
  c_fund_pend  text := coalesce(nullif(current_setting('aleya_demo.correo_fundacion_pendiente', true), ''), 'fundacion.pendiente.demo@ejemplo.com');
  -- ==========================================================================
  o_rio  constant uuid := 'dee00000-0000-4000-8000-000000000001';
  o_arm  constant uuid := 'dee00000-0000-4000-8000-000000000002';
  o_pend constant uuid := 'dee00000-0000-4000-8000-000000000003';
  v_missing text;
  v_answers jsonb;
begin
  -- 0) Guarda: este proyecto solo puede tener organizaciones [DEMO].
  if exists (select 1 from public.organizations o where o.name not like '[DEMO]%') then
    raise exception 'NO_ES_PROYECTO_DEMO: hay organizaciones reales en esta base. Este script es solo para el proyecto aleya-demo.';
  end if;

  -- 1) Las 3 cuentas deben estar invitadas antes.
  select string_agg(e, ', ') into v_missing
    from unnest(array[c_curaduria, c_fund_verif, c_fund_pend]) as e
   where not exists (select 1 from auth.users u where lower(u.email) = lower(e));
  if v_missing is not null then
    raise exception 'FALTAN_CUENTAS: invita primero en Authentication > Users: %', v_missing;
  end if;

  -- 2) Organizaciones ficticias (2 verificadas, 1 pendiente).
  insert into public.organizations (id, name, type, tier, ciudad, whatsapp, donation_channel, public_story) values
    (o_rio,  '[DEMO] Fundación Huellas del Desierto', 'FUNDACION',     'VERIFICADO_BASICO', 'Riohacha', '3990000001', 'Canal de donación ficticio (demo)', 'Organización ficticia para la demostración.'),
    (o_arm,  '[DEMO] Hogar de Paso Cafetal',          'HOGAR_DE_PASO', 'VERIFICADO_BASICO', 'Armenia',  '3990000002', 'Canal de donación ficticio (demo)', 'Organización ficticia para la demostración.'),
    (o_pend, '[DEMO] Rescatista en verificación',     'RESCATISTA_INDEPENDIENTE', 'PENDIENTE', 'Riohacha', '3990000003', null, 'Organización ficticia pendiente de verificación.')
  on conflict (id) do update set name = excluded.name, tier = excluded.tier, ciudad = excluded.ciudad, whatsapp = excluded.whatsapp;

  -- 3) Animales ficticios (los mismos del Modo Demo local).
  insert into public.pets (id, org_id, name, species, sex, size, age_months, status, ciudad, is_sterilized, is_vaccinated,
                           special_condition, story, requires_enclosed_yard, vec_e, vec_s, vec_t, vec_f, vec_c, published) values
    ('dee00000-0000-4000-8000-000000000101', o_rio, 'Brisa', 'PERRO', 'HEMBRA', 'MEDIANO', 36, 'DISPONIBLE_ADOPCION', 'Riohacha', true, true,
     'Sobreviviente de Ehrlichia, 100% recuperada. Necesita antipulgas al día todo el año.',
     'La encontraron deshidratada cerca del malecón. Hoy es una perra adulta serena que ama las siestas a la sombra y saluda a todos con calma.', false, 2, 3, 1, 2, 5, true),
    ('dee00000-0000-4000-8000-000000000102', o_rio, 'Arena', 'PERRO', 'HEMBRA', 'PEQUENO', 10, 'EN_RECUPERACION_APADRINABLE', 'Riohacha', false, true,
     'Últimas 3 semanas de tratamiento de piel y hemoparásitos. Busca padrinos o un hogar paciente.',
     'Dulce y curiosa. Su tratamiento cuesta lo que cuesta un almuerzo a la semana: con 4 padrinos lo terminamos.', false, 2, 4, 3, 4, 4, true),
    ('dee00000-0000-4000-8000-000000000103', o_rio, 'Mango', 'PERRO', 'MACHO', 'MEDIANO', 8, 'URGENTE_HOGAR_PASO', 'Riohacha', true, true,
     'Ansiedad si queda solo más de 6 horas.',
     'Cachorro noble y juguetón. Necesita con urgencia un hogar de paso donde trabajen desde casa mientras aparece su familia definitiva.', false, 4, 5, 3, 2, 5, true),
    ('dee00000-0000-4000-8000-000000000104', o_rio, 'Sol', 'GATO', 'HEMBRA', 'PEQUENO', 24, 'DISPONIBLE_ADOPCION', 'Riohacha', true, true, null,
     'Gata independiente y limpia, usa el arenero sin falla. Le encanta la brisa de la tarde en una ventana con malla.', false, 2, 2, 1, 2, 3, true),
    ('dee00000-0000-4000-8000-000000000105', o_arm, 'Tinto', 'PERRO', 'MACHO', 'MEDIANO', 96, 'DISPONIBLE_ADOPCION', 'Armenia', true, true,
     'Senior: control veterinario cada 6 meses.',
     'Su familia se fue del país y no pudo llevarlo. Es un abuelo tranquilo, perfecto para apartamento y paseos cortos bajo la lluvia.', false, 1, 3, 1, 3, 4, true),
    ('dee00000-0000-4000-8000-000000000106', o_arm, 'Guadua', 'PERRO', 'HEMBRA', 'GRANDE', 18, 'DISPONIBLE_ADOPCION', 'Armenia', true, true, null,
     'Abandonada en una vereda cafetera. Tiene muchísima energía, ama correr y necesita una familia deportista con patio cerrado.', true, 5, 4, 3, 3, 4, true),
    ('dee00000-0000-4000-8000-000000000107', o_arm, 'Niebla', 'GATO', 'HEMBRA', 'PEQUENO', 48, 'DISPONIBLE_ADOPCION', 'Armenia', true, true,
     'Tímida con niños pequeños y con otros animales: debe ser gata única.',
     'Su cuidadora falleció. Es serena y cariñosa con adultos tranquilos; necesita mallas en ventanas.', false, 1, 2, 2, 2, 1, true),
    ('dee00000-0000-4000-8000-000000000108', o_arm, 'Pancha', 'PERRO', 'HEMBRA', 'PEQUENO', 4, 'EN_RECUPERACION_APADRINABLE', 'Armenia', false, false,
     'Recuperándose de desnutrición. Esterilización programada al cumplir 6 meses.',
     'Cachorra rescatada bajo la lluvia. Ya come sola y juega; busca padrinos para sus vacunas y su esterilización.', false, 4, 4, 3, 4, 5, true),
    -- De la organización PENDIENTE: publicado, pero NO sale en el catálogo hasta verificarla.
    ('dee00000-0000-4000-8000-000000000109', o_pend, 'Chispa', 'GATO', 'MACHO', 'PEQUENO', 12, 'DISPONIBLE_ADOPCION', 'Riohacha', false, true, null,
     'Gato ficticio de una rescatista en verificación: sirve para mostrar que no aparece en el catálogo.', false, 3, 3, 3, 3, 3, true)
  on conflict (id) do nothing;

  -- 4) Roles de las cuentas de prueba.
  insert into public.members (user_id, role, org_id)
  select u.id, x.role, x.org_id
    from (values (c_curaduria, 'CURADOR', null::uuid), (c_fund_verif, 'ORG_EDITOR', o_rio), (c_fund_pend, 'ORG_EDITOR', o_pend)) as x(email, role, org_id)
    join auth.users u on lower(u.email) = lower(x.email)
  on conflict (user_id) do update set role = excluded.role, org_id = excluded.org_id;

  -- 5) Tres solicitudes ficticias, por la MISMA RPC pública que usa la app
  --    (así el semáforo lo decide el servidor). Solo si aún no existen.
  v_answers := '{"q1_frustracion_adaptacion":"q1_a","q2_presencia_diaria":"q2_a","q3_imprevisto_veterinario":"q3_a","q4_vivienda_dos_anos":"q4_a","q5_ritmo_de_vida":"q5_b","q6_hogar_convivencia":"q6_a","q7_compromiso_etico":"q7_a"}';
  if not exists (select 1 from public.applications where id = 'dee00000-0000-4000-8000-000000000201') then
    perform public.submit_application(jsonb_build_object(
      'id', 'dee00000-0000-4000-8000-000000000201', 'pet_id', 'dee00000-0000-4000-8000-000000000101', 'type', 'ADOPCION',
      'applicant_name', 'Laura Ficticia', 'applicant_whatsapp', '3990000101', 'applicant_city', 'Riohacha', 'housing_type', 'CASA_CON_PATIO',
      'has_safety_nets', true, 'answers', v_answers, 'test_version', 'demo', 'client_score', 88, 'client_status', 'FILTRO_VERDE',
      'consent_version', 'demo-ficticio', 'website', ''));
  end if;
  if not exists (select 1 from public.applications where id = 'dee00000-0000-4000-8000-000000000202') then
    perform public.submit_application(jsonb_build_object(
      'id', 'dee00000-0000-4000-8000-000000000202', 'pet_id', 'dee00000-0000-4000-8000-000000000105', 'type', 'ADOPCION',
      'applicant_name', 'Ana Ficticia', 'applicant_whatsapp', '3990000102', 'applicant_city', 'Armenia', 'housing_type', 'APARTAMENTO',
      'has_safety_nets', true,
      'answers', v_answers || '{"q2_presencia_diaria":"q2_b","q3_imprevisto_veterinario":"q3_b","q4_vivienda_dos_anos":"q4_d","q7_compromiso_etico":"q7_b"}',
      'test_version', 'demo', 'client_score', 70, 'client_status', 'FILTRO_VERDE', 'consent_version', 'demo-ficticio', 'website', ''));
  end if;
  -- Pedro tiene banderas de BIENESTAR (q5_d, q7_d): desde S2 (DOM-02, migración 0006) solo
  -- puede APADRINAR. Sigue siendo el caso ROJO de la demo (lo decide el servidor).
  if not exists (select 1 from public.applications where id = 'dee00000-0000-4000-8000-000000000203') then
    perform public.submit_application(jsonb_build_object(
      'id', 'dee00000-0000-4000-8000-000000000203', 'pet_id', 'dee00000-0000-4000-8000-000000000106', 'type', 'APADRINAMIENTO',
      'applicant_name', 'Pedro Ficticio', 'applicant_whatsapp', '3990000103', 'applicant_city', 'Armenia', 'housing_type', 'APARTAMENTO',
      'has_safety_nets', false,
      'answers', '{"q1_frustracion_adaptacion":"q1_d","q2_presencia_diaria":"q2_d","q3_imprevisto_veterinario":"q3_d","q4_vivienda_dos_anos":"q4_c","q5_ritmo_de_vida":"q5_d","q6_hogar_convivencia":"q6_d","q7_compromiso_etico":"q7_d"}'::jsonb,
      'test_version', 'demo', 'client_score', 20, 'client_status', 'FILTRO_ROJO', 'consent_version', 'demo-ficticio', 'website', ''));
  end if;
  -- Si la demo se cargó antes de S2, Pedro quedó como ADOPCION: se corrige (solo esta fila ficticia).
  update public.applications set type = 'APADRINAMIENTO'
   where id = 'dee00000-0000-4000-8000-000000000203' and type <> 'APADRINAMIENTO';
end;
$$;

-- Verificación (solo lectura). Esperado:
--   cuentas: 3 filas (CURADOR, ORG_EDITOR verificada, ORG_EDITOR pendiente)
--   catálogo: 8 animales (Chispa NO aparece: su organización está PENDIENTE)
--   solicitudes: 3 (Laura → FILTRO_VERDE, Ana → FILTRO_AMARILLO, Pedro → FILTRO_ROJO · APADRINAMIENTO)
select u.email, m.role, o.name as organizacion, o.tier
  from public.members m join auth.users u on u.id = m.user_id left join public.organizations o on o.id = m.org_id
 order by m.role, u.email;
select jsonb_array_length(public.get_catalog()) as animales_en_catalogo;
select applicant_name, status from public.applications where consent_version = 'demo-ficticio' order by applicant_name;

commit;

-- Resumen (ver "Resultado esperado" arriba).
select (select count(*) from public.organizations)                                   as organizaciones,
       jsonb_array_length(public.get_catalog())                                     as animales_en_catalogo,
       (select count(*) from public.members)                                         as cuentas_con_rol,
       (select string_agg(applicant_name || ' → ' || status, ' · ' order by applicant_name)
          from public.applications where consent_version = 'demo-ficticio')          as solicitudes,
       (select enabled from private.feature_flags where name = 'escudo_compartido')  as escudo_compartido;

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

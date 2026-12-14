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

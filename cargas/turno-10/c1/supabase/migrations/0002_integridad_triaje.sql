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

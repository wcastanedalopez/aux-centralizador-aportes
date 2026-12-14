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

-- =============================================================================
--  ALEYA · PAQUETE DE DEMO · verificar-demo.sql
--  Ejecútalo en "aleya-demo" DESPUÉS de aplicar-demo.sql. Puedes repetirlo cuando
--  quieras: NO deja datos y NO cambia la bandera del Escudo.
-- =============================================================================
--  Reúne en un solo bloque las verificaciones de las fases A1–A5 (informes A1 §4,
--  A2 §4, A3 §7.2, A4 §6 y S2 §4) más las de los datos de la demo:
--    ESTRUCTURA_VERIFICADO · listas del triaje, permisos, FK, políticas, columnas, bandera (9)
--    A1_VERIFICADO         · el servidor recalcula el triaje (5 comprobaciones)
--    A2_VERIFICADO         · actas y seguimientos no se borran en cascada (3)
--    A3_VERIFICADO         · límites: marcar por mascota/global, bloquear por teléfono (3, o 2)
--    A4_VERIFICADO         · Escudo por organización: sin cruce entre organizaciones (4)
--    A5_VERIFICADO         · DOM-02: con bandera de bienestar solo se apadrina (5)
--    DEMO_VERIFICADO       · todo [DEMO], todo 399, roles de prueba, catálogo y Pedro (6)
--  Cada sección corre en su propia sub-transacción y deshace sus datos de prueba.
--
--  El bloque termina A PROPÓSITO con un error, para que no quede nada guardado:
--    Correcto:  ERROR: TODO_VERIFICADO · 7/7 · ESTRUCTURA_VERIFICADO … | A1_VERIFICADO … | …
--    Incorrecto: ERROR: TODO_FALLO · n/7 · … → copia el mensaje completo y no sigas con la demo.
--
--  Cómo ejecutarlo:
--    · SQL Editor de aleya-demo → pega TODO el archivo → Run.
--    · o con psql:  psql "$SUPABASE_DEMO_DB_URL" -v ON_ERROR_STOP=1 -f supabase/demo/verificar-demo.sql
--      (psql sale con código 3 por el error a propósito: lee el mensaje).
-- =============================================================================

do $verificar$
declare
  v_msg     text;
  v_res     text[] := '{}';
  v_ok      int := 0;
  v_total   constant int := 7;
  -- Test completo y sano (7/7, sin banderas BLOQUEO ni REDIRECCION).
  v_full    constant jsonb := '{"q1_frustracion_adaptacion":"q1_a","q2_presencia_diaria":"q2_a","q3_imprevisto_veterinario":"q3_a","q4_vivienda_dos_anos":"q4_a","q5_ritmo_de_vida":"q5_b","q6_hogar_convivencia":"q6_a","q7_compromiso_etico":"q7_a"}';
begin
  -- ===========================================================================
  -- 1) ESTRUCTURA (A1 §4.5, A2 §4.6, A3 §7.2.5, A4 §6.1, S2 §4)
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_n   int := 0;
      v_def text;
    begin
      if cardinality(private.triage_questions()) <> 7 or cardinality(private.triage_options()) <> 28 then
        raise exception 'ESTRUCTURA_FALLO · listas del triaje: % preguntas, % opciones (esperado 7 y 28)',
          cardinality(private.triage_questions()), cardinality(private.triage_options());
      end if;
      v_n := v_n + 1;

      if (select array_agg(x order by x) from unnest(private.triage_blocking_options()) x) <> array['q4_c','q5_d','q7_c','q7_d']
         or (select array_agg(x order by x) from unnest(private.triage_redirect_options()) x) <> array['q1_d','q2_d','q3_d','q4_d'] then
        raise exception 'ESTRUCTURA_FALLO · opciones BLOQUEO/REDIRECCION distintas a las del test';
      end if;
      v_n := v_n + 1;

      if not has_function_privilege('anon', 'public.submit_application(jsonb)', 'execute')
         or not has_function_privilege('authenticated', 'public.submit_application(jsonb)', 'execute')
         or has_function_privilege('anon', 'private.triage_blocking_options()', 'execute')
         or has_function_privilege('authenticated', 'private.triage_blocking_options()', 'execute')
         or has_function_privilege('anon', 'private.triage_redirect_options()', 'execute') then
        raise exception 'ESTRUCTURA_FALLO · permisos de la postulación o de las listas privadas del triaje';
      end if;
      v_n := v_n + 1;

      if exists (select 1 from pg_proc
                  where oid in ('public.submit_application(jsonb)'::regprocedure, 'public.verify_adopter_hash_secure(text,text)'::regprocedure,
                                'private.rate_limit_exceeded(text,text,int,interval)'::regprocedure, 'private.escudo_compartido()'::regprocedure)
                    and not (prosecdef and 'search_path=""' = any(coalesce(proconfig, '{}')))) then
        raise exception 'ESTRUCTURA_FALLO · una función sensible no es SECURITY DEFINER con search_path vacío';
      end if;
      v_n := v_n + 1;

      if (select count(*) filter (where c.confdeltype = 'r') from pg_constraint c
            join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
           where c.contype = 'f'
             and ((c.conrelid = 'public.adoption_contracts'::regclass and a.attname in ('pet_id', 'org_id'))
               or (c.conrelid = 'public.followups'::regclass and a.attname = 'application_id'))) <> 3 then
        raise exception 'ESTRUCTURA_FALLO · las 3 FK de actas y seguimientos no están en RESTRICT (A2)';
      end if;
      v_n := v_n + 1;

      if (select count(*) from pg_policies where schemaname = 'public' and tablename = 'pets' and cmd = 'DELETE') <> 1
         or not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'pets' and cmd = 'DELETE' and qual like '%is_curator()%')
         or pg_get_functiondef('private.purge_expired_data()'::regprocedure) not like '%not exists (select 1 from public.followups f%' then
        raise exception 'ESTRUCTURA_FALLO · borrado de mascotas o purga distintos a A2';
      end if;
      v_n := v_n + 1;

      v_def := pg_get_functiondef('public.submit_application(jsonb)'::regprocedure);
      if not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'applications' and column_name = 'spam_suspect'
                        and data_type = 'boolean' and is_nullable = 'NO' and column_default = 'false')
         or v_def not like '%rate_limit_exceeded(''APP_PET''%' or v_def not like '%check_rate_limit(''APP_TEL''%'
         or v_def not like '%check_rate_limit(''APP_IP''%' or v_def like '%check_rate_limit(''APP_PET''%' then
        raise exception 'ESTRUCTURA_FALLO · límites de la postulación distintos a A3';
      end if;
      v_n := v_n + 1;

      if to_regclass('private.feature_flags') is null
         or not exists (select 1 from private.feature_flags where name = 'escudo_compartido')
         or has_table_privilege('anon', 'private.feature_flags', 'select')
         or has_table_privilege('authenticated', 'private.feature_flags', 'select')
         or has_table_privilege('authenticated', 'private.feature_flags', 'update')
         or has_function_privilege('anon', 'private.escudo_compartido()', 'execute')
         or has_function_privilege('authenticated', 'private.escudo_compartido()', 'execute') then
        raise exception 'ESTRUCTURA_FALLO · bandera escudo_compartido ausente o expuesta (A4)';
      end if;
      v_n := v_n + 1;

      -- S2 · DOM-02: lista de bienestar (q5_d TENENCIA_AISLADA, q7_d RECHAZA_ESTERILIZACION), privada y en uso.
      if to_regprocedure('private.triage_welfare_options()') is null then
        raise exception 'ESTRUCTURA_FALLO · falta private.triage_welfare_options() (migración 0006)';
      end if;
      if (select array_agg(x order by x) from unnest(private.triage_welfare_options()) x) <> array['q5_d','q7_d']
         or has_function_privilege('anon', 'private.triage_welfare_options()', 'execute')
         or has_function_privilege('authenticated', 'private.triage_welfare_options()', 'execute')
         or v_def not like '%private.triage_welfare_options()%' or v_def not like '%SOLO_APADRINAMIENTO%' then
        raise exception 'ESTRUCTURA_FALLO · lista de bienestar distinta, expuesta o sin usar en la postulación (S2)';
      end if;
      v_n := v_n + 1;

      raise exception 'ESTRUCTURA_VERIFICADO · %/9', v_n;
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'ESTRUCTURA_') then v_msg := 'ESTRUCTURA_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'ESTRUCTURA_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- 2) A1 · el servidor recalcula el triaje (informe A1 §4, paso 6)
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_pet  uuid;
      v_id   uuid;
      v_row  record;
      v_base jsonb;
    begin
      select p.id into v_pet
        from public.pets p join public.organizations o on o.id = p.org_id
       where p.published and o.tier <> 'PENDIENTE' and p.status <> 'ADOPTADO'
       limit 1;
      if v_pet is null then
        raise exception 'A1_SIN_MASCOTA · no hay una mascota publicada de una organización verificada';
      end if;
      v_base := jsonb_build_object('pet_id', v_pet, 'type', 'ADOPCION', 'applicant_name', 'Prueba A1',
                'applicant_city', 'Riohacha', 'housing_type', 'CASA', 'has_safety_nets', false,
                'test_version', '2.0.0', 'consent_version', 'verificacion-a1', 'client_score', 100, 'website', '');

      -- (a) answers = {} → INVALID_ANSWERS
      begin
        perform public.submit_application(v_base || jsonb_build_object('id', gen_random_uuid(), 'applicant_whatsapp', '3990009101', 'answers', '{}'::jsonb));
        raise exception 'A1_FALLO · aceptó answers vacío';
      exception when others then
        if sqlerrm <> 'INVALID_ANSWERS' then raise; end if;
      end;

      -- (b) respuesta de otra pregunta → INVALID_ANSWERS
      begin
        perform public.submit_application(v_base || jsonb_build_object('id', gen_random_uuid(), 'applicant_whatsapp', '3990009102',
                'answers', v_full || '{"q1_frustracion_adaptacion":"q7_d"}'::jsonb));
        raise exception 'A1_FALLO · aceptó una respuesta de otra pregunta';
      exception when others then
        if sqlerrm <> 'INVALID_ANSWERS' then raise; end if;
      end;

      -- (c) q4_c con is_rented=false en el payload → is_rented=true, sin permiso
      v_id := gen_random_uuid();
      perform public.submit_application(v_base || jsonb_build_object('id', v_id, 'applicant_whatsapp', '3990009103',
              'answers', v_full || '{"q4_vivienda_dos_anos":"q4_c"}'::jsonb, 'is_rented', false, 'has_landlord_permission', true,
              'client_status', 'FILTRO_VERDE'));
      select is_rented, has_landlord_permission into v_row from public.applications where id = v_id;
      if not (v_row.is_rented and not v_row.has_landlord_permission) then
        raise exception 'A1_FALLO · vivienda no derivada de q4 (is_rented=%, permiso=%)', v_row.is_rented, v_row.has_landlord_permission;
      end if;

      -- (d) BLOQUEO (q7_c) con client_status=FILTRO_VERDE → FILTRO_ROJO
      --     (S2: q7_d es de bienestar y con ADOPCION ya no entra; ver la sección A5)
      v_id := gen_random_uuid();
      perform public.submit_application(v_base || jsonb_build_object('id', v_id, 'applicant_whatsapp', '3990009104',
              'answers', v_full || '{"q7_compromiso_etico":"q7_c"}'::jsonb, 'client_status', 'FILTRO_VERDE'));
      select status into v_row from public.applications where id = v_id;
      if v_row.status <> 'FILTRO_ROJO' then
        raise exception 'A1_FALLO · BLOQUEO no forzó Rojo (status=%)', v_row.status;
      end if;

      -- (e) REDIRECCION (q2_d) con client_status=FILTRO_VERDE → FILTRO_AMARILLO
      v_id := gen_random_uuid();
      perform public.submit_application(v_base || jsonb_build_object('id', v_id, 'applicant_whatsapp', '3990009105',
              'answers', v_full || '{"q2_presencia_diaria":"q2_d"}'::jsonb, 'client_status', 'FILTRO_VERDE'));
      select status into v_row from public.applications where id = v_id;
      if v_row.status <> 'FILTRO_AMARILLO' then
        raise exception 'A1_FALLO · REDIRECCION no bajó el Verde a Amarillo (status=%)', v_row.status;
      end if;

      raise exception 'A1_VERIFICADO · 5/5';
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'A1_') then v_msg := 'A1_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'A1_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- 3) A2 · actas y seguimientos no se borran en cascada (informe A2 §4, paso 7)
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_org uuid := gen_random_uuid();
      v_pet uuid := gen_random_uuid();
      v_app uuid := gen_random_uuid();
    begin
      insert into public.organizations (id, name, type, tier, ciudad, whatsapp)
      values (v_org, '[DEMO] Verificación A2', 'FUNDACION', 'PENDIENTE', 'Riohacha', '3990009200');
      insert into public.pets (id, org_id, name, species, sex, size, age_months, ciudad, story, vec_e, vec_s, vec_t, vec_f, vec_c, published)
      values (v_pet, v_org, 'Prueba A2', 'PERRO', 'HEMBRA', 'MEDIANO', 24, 'Riohacha', 'Mascota de verificación A2', 3, 3, 3, 3, 3, false);
      insert into public.adoption_contracts (pet_id, org_id, contract_number, document_sha256, signer_name)
      values (v_pet, v_org, 'ACTA-RIO-20261212-A2A2', repeat('0', 64), 'Verificacion A2');
      insert into public.applications (id, pet_id, type, status, applicant_name, applicant_whatsapp, whatsapp_hmac, applicant_city,
        housing_type, is_rented, has_landlord_permission, has_safety_nets, answers, test_version, consent_version)
      values (v_app, v_pet, 'ADOPCION', 'DESCARTADO', 'Verificacion A2', '3990009200', 'verificacion-a2', 'Riohacha',
        'CASA', false, true, false, '{}'::jsonb, 'verificacion', 'verificacion-a2');
      insert into public.followups (application_id, milestone) values (v_app, 'DIA_3');

      begin
        delete from public.pets where id = v_pet;
        raise exception 'A2_FALLO · se borró una mascota con acta';
      exception when restrict_violation or foreign_key_violation then null;
      end;
      begin
        delete from public.organizations where id = v_org;
        raise exception 'A2_FALLO · se borró una organización con actas';
      exception when restrict_violation or foreign_key_violation then null;
      end;
      begin
        delete from public.applications where id = v_app;
        raise exception 'A2_FALLO · se borró una solicitud con seguimiento';
      exception when restrict_violation or foreign_key_violation then null;
      end;

      raise exception 'A2_VERIFICADO · 3/3';
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'A2_') then v_msg := 'A2_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'A2_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- 4) A3 · límites: por mascota/global marcan, por teléfono bloquea (informe A3 §7.2, paso 6)
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_org    uuid := gen_random_uuid();
      v_pet    uuid := gen_random_uuid();
      v_a1     uuid := gen_random_uuid();
      v_a2     uuid := gen_random_uuid();
      v_global int;
      v_n      int := 0;
      v_payload jsonb;
    begin
      insert into public.organizations (id, name, type, tier, ciudad, whatsapp)
      values (v_org, '[DEMO] Verificación A3', 'FUNDACION', 'VERIFICADO_BASICO', 'Riohacha', '3990000900');
      insert into public.pets (id, org_id, name, species, sex, size, age_months, ciudad, story, vec_e, vec_s, vec_t, vec_f, vec_c, published)
      values (v_pet, v_org, 'Prueba A3', 'PERRO', 'MACHO', 'MEDIANO', 24, 'Riohacha', 'Mascota de verificación A3', 3, 3, 3, 3, 3, true);
      v_payload := jsonb_build_object('pet_id', v_pet, 'type', 'ADOPCION', 'applicant_name', 'Verificacion A3',
        'applicant_city', 'Riohacha', 'housing_type', 'CASA', 'answers', v_full, 'test_version', 'verificacion',
        'client_status', 'FILTRO_VERDE', 'consent_version', 'verificacion-a3', 'website', '');

      -- (a) Una postulación normal entra SIN marca (con 600+ postulaciones hoy, la marca global es correcta: se omite).
      select count(*) into v_global from private.rate_limit_events where bucket = 'APP_GLOBAL' and created_at > now() - interval '24 hours';
      perform public.submit_application(v_payload || jsonb_build_object('id', v_a1, 'applicant_whatsapp', '3990000901'));
      if v_global < 600 then
        if (select spam_suspect from public.applications where id = v_a1) then raise exception 'A3_FALLO · una postulación normal quedó marcada'; end if;
        v_n := v_n + 1;
      end if;

      -- (b) Con la mascota en 40 postulaciones del día, la siguiente ENTRA y queda marcada.
      insert into private.rate_limit_events (bucket, key_hash) select 'APP_PET', v_pet::text from generate_series(1, 40);
      begin
        perform public.submit_application(v_payload || jsonb_build_object('id', v_a2, 'applicant_whatsapp', '3990000902'));
      exception when others then
        raise exception 'A3_FALLO · la postulación 41 de la mascota fue rechazada: %', sqlerrm;
      end;
      if not (select spam_suspect from public.applications where id = v_a2) then raise exception 'A3_FALLO · la postulación 41 no quedó marcada'; end if;
      v_n := v_n + 1;

      -- (c) 4.ª del mismo teléfono en 24 h → RATE_LIMIT.
      for i in 1..2 loop
        perform public.submit_application(v_payload || jsonb_build_object('id', gen_random_uuid(), 'applicant_whatsapp', '3990000902'));
      end loop;
      begin
        perform public.submit_application(v_payload || jsonb_build_object('id', gen_random_uuid(), 'applicant_whatsapp', '3990000902'));
        raise exception 'A3_FALLO · la 4.ª del mismo teléfono no se bloqueó';
      exception when others then
        if sqlerrm <> 'RATE_LIMIT' then raise; end if;
      end;
      v_n := v_n + 1;

      raise exception 'A3_VERIFICADO · %/%', v_n, case when v_global < 600 then 3 else 2 end;
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'A3_') then v_msg := 'A3_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'A3_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- 5) A4 · Escudo por organización (informe A4 §3 y §6). Sin sesiones: la alerta se
  --    inserta directo y se postula por la RPC pública. La bandera se apaga SOLO dentro
  --    de esta sección (se deshace al final): no cambia el estado real de la demo.
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_a    uuid := gen_random_uuid();
      v_b    uuid := gen_random_uuid();
      v_pa   uuid := gen_random_uuid();
      v_pb   uuid := gen_random_uuid();
      v_ida  uuid := gen_random_uuid();
      v_idb  uuid := gen_random_uuid();
      v_tel  constant text := '3990009401';
      v_row  record;
      v_n    int := 0;
      v_payload jsonb;
    begin
      update private.feature_flags set enabled = false where name = 'escudo_compartido';
      if not found then raise exception 'A4_FALLO · no existe la bandera escudo_compartido'; end if;
      if private.escudo_compartido() then raise exception 'A4_FALLO · escudo_compartido() es verdadero con la bandera apagada'; end if;
      v_n := v_n + 1;

      insert into public.organizations (id, name, type, tier, ciudad, whatsapp) values
        (v_a, '[DEMO] Verificación A4-A', 'FUNDACION', 'VERIFICADO_BASICO', 'Riohacha', '3990009410'),
        (v_b, '[DEMO] Verificación A4-B', 'FUNDACION', 'VERIFICADO_BASICO', 'Armenia',  '3990009420');
      insert into public.pets (id, org_id, name, species, sex, size, age_months, ciudad, story, vec_e, vec_s, vec_t, vec_f, vec_c, published) values
        (v_pa, v_a, 'Prueba A4-A', 'PERRO', 'HEMBRA', 'MEDIANO', 24, 'Riohacha', 'Mascota de verificación A4', 3, 3, 3, 3, 3, true),
        (v_pb, v_b, 'Prueba A4-B', 'PERRO', 'HEMBRA', 'MEDIANO', 24, 'Armenia',  'Mascota de verificación A4', 3, 3, 3, 3, 3, true);
      -- Reporte de la organización B sobre el teléfono v_tel.
      insert into private.security_hash_alerts (identifier_hmac, id_type, severity, ciudad_origen, reported_by_org)
      values (private.hmac_identifier('TEL', private.normalize_identifier(v_tel, 'TEL')), 'TEL', 'ALTA_MALTRATO_ABANDONO', 'Armenia', v_b);
      v_payload := jsonb_build_object('type', 'ADOPCION', 'applicant_name', 'Verificacion A4', 'applicant_whatsapp', v_tel,
        'applicant_city', 'Riohacha', 'housing_type', 'CASA', 'answers', v_full, 'test_version', 'verificacion',
        'client_status', 'FILTRO_VERDE', 'consent_version', 'verificacion-a4', 'website', '');

      -- (b) A un animal de A: el reporte de B NO la marca.
      perform public.submit_application(v_payload || jsonb_build_object('id', v_ida, 'pet_id', v_pa));
      select status, shield_flag into v_row from public.applications where id = v_ida;
      if v_row.shield_flag or v_row.status = 'FILTRO_ROJO' then
        raise exception 'A4_FALLO · el reporte de otra organización marcó la postulación (status=%, escudo=%)', v_row.status, v_row.shield_flag;
      end if;
      v_n := v_n + 1;

      -- (c) A un animal de B (la que reportó): ROJO silencioso con alerta.
      perform public.submit_application(v_payload || jsonb_build_object('id', v_idb, 'pet_id', v_pb));
      select status, shield_flag into v_row from public.applications where id = v_idb;
      if not (v_row.shield_flag and v_row.status = 'FILTRO_ROJO') then
        raise exception 'A4_FALLO · el reporte propio no marcó la postulación (status=%, escudo=%)', v_row.status, v_row.shield_flag;
      end if;
      v_n := v_n + 1;

      -- (d) La consulta del Escudo exige sesión de un actor verificado.
      begin
        perform public.verify_adopter_hash_secure(v_tel, 'TEL');
        raise exception 'A4_FALLO · la consulta del Escudo respondió sin sesión';
      exception when others then
        if sqlerrm <> 'NOT_AUTHORIZED' then raise; end if;
      end;
      v_n := v_n + 1;

      raise exception 'A4_VERIFICADO · %/4', v_n;
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'A4_') then v_msg := 'A4_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'A4_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- 6) A5 · DOM-02: con una bandera de bienestar solo se apadrina (informe S2 §4, migración 0006)
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_pet  uuid;
      v_id   uuid;
      v_row  record;
      v_n    int := 0;
      v_base jsonb;
    begin
      select p.id into v_pet
        from public.pets p join public.organizations o on o.id = p.org_id
       where p.published and o.tier <> 'PENDIENTE' and p.status <> 'ADOPTADO'
       limit 1;
      if v_pet is null then
        raise exception 'A5_SIN_MASCOTA · no hay una mascota publicada de una organización verificada';
      end if;
      v_base := jsonb_build_object('pet_id', v_pet, 'applicant_name', 'Prueba A5', 'applicant_city', 'Riohacha',
                'housing_type', 'CASA', 'has_safety_nets', false, 'test_version', '2.0.0',
                'consent_version', 'verificacion-a5', 'client_score', 100, 'client_status', 'FILTRO_VERDE', 'website', '');

      -- (a) ADOPCION con q7_d (RECHAZA_ESTERILIZACION) → SOLO_APADRINAMIENTO
      begin
        perform public.submit_application(v_base || jsonb_build_object('id', gen_random_uuid(), 'type', 'ADOPCION',
                'applicant_whatsapp', '3990009501', 'answers', v_full || '{"q7_compromiso_etico":"q7_d"}'::jsonb));
        raise exception 'A5_FALLO · aceptó ADOPCION con una bandera de bienestar (q7_d)';
      exception when others then
        if sqlerrm <> 'SOLO_APADRINAMIENTO' then raise; end if;
      end;
      v_n := v_n + 1;

      -- (b) HOGAR_DE_PASO con q5_d (TENENCIA_AISLADA) → SOLO_APADRINAMIENTO
      begin
        perform public.submit_application(v_base || jsonb_build_object('id', gen_random_uuid(), 'type', 'HOGAR_DE_PASO',
                'applicant_whatsapp', '3990009502', 'answers', v_full || '{"q5_ritmo_de_vida":"q5_d"}'::jsonb));
        raise exception 'A5_FALLO · aceptó HOGAR_DE_PASO con una bandera de bienestar (q5_d)';
      exception when others then
        if sqlerrm <> 'SOLO_APADRINAMIENTO' then raise; end if;
      end;
      v_n := v_n + 1;

      -- (c) APADRINAMIENTO con q7_d → entra, en FILTRO_ROJO
      v_id := gen_random_uuid();
      perform public.submit_application(v_base || jsonb_build_object('id', v_id, 'type', 'APADRINAMIENTO',
              'applicant_whatsapp', '3990009503', 'answers', v_full || '{"q7_compromiso_etico":"q7_d"}'::jsonb));
      select type, status into v_row from public.applications where id = v_id;
      if v_row.type is distinct from 'APADRINAMIENTO' or v_row.status <> 'FILTRO_ROJO' then
        raise exception 'A5_FALLO · el apadrinamiento con bandera de bienestar no entró en Rojo (tipo=%, status=%)', v_row.type, v_row.status;
      end if;
      v_n := v_n + 1;

      -- (d) y (e) No regresión: solo SIN_PERMISO_VIVIENDA (q4_c) entra como antes, en ADOPCION y en HOGAR_DE_PASO.
      v_id := gen_random_uuid();
      perform public.submit_application(v_base || jsonb_build_object('id', v_id, 'type', 'ADOPCION',
              'applicant_whatsapp', '3990009504', 'answers', v_full || '{"q4_vivienda_dos_anos":"q4_c"}'::jsonb));
      select status into v_row from public.applications where id = v_id;
      if v_row.status is distinct from 'FILTRO_ROJO' then
        raise exception 'A5_FALLO · ADOPCION con solo q4_c no entró como antes (status=%)', v_row.status;
      end if;
      v_n := v_n + 1;
      v_id := gen_random_uuid();
      perform public.submit_application(v_base || jsonb_build_object('id', v_id, 'type', 'HOGAR_DE_PASO',
              'applicant_whatsapp', '3990009505', 'answers', v_full || '{"q4_vivienda_dos_anos":"q4_c"}'::jsonb));
      if not exists (select 1 from public.applications where id = v_id and type = 'HOGAR_DE_PASO') then
        raise exception 'A5_FALLO · HOGAR_DE_PASO con solo q4_c no entró como antes';
      end if;
      v_n := v_n + 1;

      raise exception 'A5_VERIFICADO · %/5', v_n;
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'A5_') then v_msg := 'A5_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'A5_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- 7) DEMO · los datos son ficticios y las cuentas de prueba tienen su rol.
  --    (Tolera el uso normal de la demo: animales adoptados o solicitudes ya gestionadas.)
  -- ===========================================================================
  v_msg := null;
  begin
    declare
      v_n        int := 0;
      v_catalogo jsonb := public.get_catalog();
      v_bandera  boolean;
    begin
      if exists (select 1 from public.organizations where name not like '[DEMO]%') then
        raise exception 'DEMO_FALLO · hay organizaciones sin el prefijo [DEMO]: esto no es aleya-demo';
      end if;
      if (select count(*) from public.organizations where id in ('dee00000-0000-4000-8000-000000000001',
            'dee00000-0000-4000-8000-000000000002', 'dee00000-0000-4000-8000-000000000003')) <> 3 then
        raise exception 'DEMO_FALLO · faltan las 3 organizaciones de la demo: ejecuta aplicar-demo.sql';
      end if;
      v_n := v_n + 1;

      if exists (select 1 from (select whatsapp t from public.organizations
                                union all select applicant_whatsapp from public.applications) x
                  where regexp_replace(x.t, '\D', '', 'g') !~ '^(57)?399') then
        raise exception 'DEMO_FALLO · hay un WhatsApp que no es ficticio (prefijo 399)';
      end if;
      v_n := v_n + 1;

      if jsonb_array_length(v_catalogo) = 0
         or exists (select 1 from jsonb_array_elements(v_catalogo) e where e ->> 'name' = 'Chispa') then
        raise exception 'DEMO_FALLO · catálogo vacío o con el animal de la organización PENDIENTE (Chispa)';
      end if;
      v_n := v_n + 1;

      if (select count(*) from public.applications where id in ('dee00000-0000-4000-8000-000000000201',
            'dee00000-0000-4000-8000-000000000202', 'dee00000-0000-4000-8000-000000000203')) <> 3 then
        raise exception 'DEMO_FALLO · faltan las 3 solicitudes ficticias (Laura, Ana, Pedro)';
      end if;
      v_n := v_n + 1;

      if not exists (select 1 from public.members where role = 'CURADOR')
         or not exists (select 1 from public.members where role = 'ORG_EDITOR' and org_id = 'dee00000-0000-4000-8000-000000000001')
         or not exists (select 1 from public.members where role = 'ORG_EDITOR' and org_id = 'dee00000-0000-4000-8000-000000000003') then
        raise exception 'DEMO_FALLO · faltan cuentas de prueba con rol (curaduría, fundación verificada, fundación pendiente)';
      end if;
      v_n := v_n + 1;

      -- S2 · DOM-02: Pedro (banderas de bienestar) es una solicitud de APADRINAMIENTO.
      if not exists (select 1 from public.applications where id = 'dee00000-0000-4000-8000-000000000203' and type = 'APADRINAMIENTO') then
        raise exception 'DEMO_FALLO · la solicitud de Pedro no es APADRINAMIENTO: vuelve a ejecutar aplicar-demo.sql';
      end if;
      v_n := v_n + 1;

      select enabled into v_bandera from private.feature_flags where name = 'escudo_compartido';
      raise exception 'DEMO_VERIFICADO · %/6 (catálogo: % animales · cuentas con rol: % · Escudo compartido: %)',
        v_n, jsonb_array_length(v_catalogo), (select count(*) from public.members),
        case when v_bandera then 'ENCENDIDO' else 'apagado' end;
    end;
  exception when others then
    v_msg := sqlerrm;
  end;
  if v_msg is null or not starts_with(v_msg, 'DEMO_') then v_msg := 'DEMO_FALLO · ' || coalesce(v_msg, 'sin resultado'); end if;
  if starts_with(v_msg, 'DEMO_VERIFICADO') then v_ok := v_ok + 1; end if;
  v_res := v_res || v_msg;

  -- ===========================================================================
  -- Resultado (error a propósito: deshace todo).
  -- ===========================================================================
  raise exception '% · %/% · % (este error es a propósito: no deja datos)',
    case when v_ok = v_total then 'TODO_VERIFICADO' else 'TODO_FALLO' end, v_ok, v_total, array_to_string(v_res, ' | ');
end
$verificar$;

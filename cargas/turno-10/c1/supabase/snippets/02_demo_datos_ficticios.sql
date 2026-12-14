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

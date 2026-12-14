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

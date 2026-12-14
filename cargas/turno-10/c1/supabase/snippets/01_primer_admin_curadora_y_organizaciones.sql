-- =============================================================================
--  ARRANQUE DE CUENTAS (ejecutar en Supabase > SQL Editor DESPUÉS de la 0001)
-- =============================================================================
--  1) Invita primero los correos en: Authentication > Users > "Invite user".
--  2) Reemplaza los correos de abajo y ejecuta este archivo.
--  Nadie puede auto-registrarse en la app (shouldCreateUser = false).
-- =============================================================================

-- Ingeniero = ADMIN · Psicóloga = CURADOR (publica y triagea para cualquier organización)
insert into public.members (user_id, role)
select u.id, 'ADMIN' from auth.users u where u.email = 'CORREO_DEL_INGENIERO@ejemplo.com'
on conflict (user_id) do update set role = excluded.role, org_id = null;

insert into public.members (user_id, role)
select u.id, 'CURADOR' from auth.users u where u.email = 'CORREO_DE_LA_PSICOLOGA@ejemplo.com'
on conflict (user_id) do update set role = excluded.role, org_id = null;

-- Verificación: deben salir 2 filas.
select u.email, m.role from public.members m join auth.users u on u.id = m.user_id;

-- -----------------------------------------------------------------------------
-- Registrar una fundación aliada REAL (solo Riohacha o Armenia).
-- tier: 'PENDIENTE' (no aparece en el catálogo) -> 'VERIFICADO_BASICO' tras la
-- verificación (RUT/cámara de comercio, o aval de una veterinaria aliada).
-- Quita los "--" del bloque que necesites:
-- -----------------------------------------------------------------------------
-- insert into public.organizations (name, type, tier, ciudad, whatsapp, donation_channel)
-- values ('Nombre real de la fundación', 'FUNDACION', 'PENDIENTE', 'Riohacha', '3001234567', 'Nequi 300 123 4567 (titular: ...)');

-- update public.organizations set tier = 'VERIFICADO_BASICO' where name = 'Nombre real de la fundación';

-- Dar acceso a una persona de esa fundación (invítala primero por correo):
-- insert into public.members (user_id, role, org_id)
-- select u.id, 'ORG_EDITOR', o.id
-- from auth.users u, public.organizations o
-- where u.email = 'correo@fundacion.org' and o.name = 'Nombre real de la fundación';

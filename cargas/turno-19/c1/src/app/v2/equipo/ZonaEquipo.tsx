/**
 * ZONA DEL EQUIPO V2 (S7 · D4): armazón en tema noche para /panel, /contrato, /escudo y /publicar
 * (maquetas FundacionV4, FundacionMovilV4, ActaV4, ActaMovilV4, EscudoV4, PublicarV4, PublicarMovilV4).
 *
 * GUARDA: la misma decisión que RequireMembership de la V1 (src/lib/acceso-equipo.ts):
 *  - sin sesión → "Acceso para fundaciones" y NADA más: ninguna pantalla hija se monta, así que ninguna llama
 *    a la API (HANDOFF §11: "acceso denegado SIN que la API devuelva datos protegidos");
 *  - organización pendiente → sin Escudo (mismo requireVerified de la V1);
 *  - la interfaz oculta; la base de datos impide (RLS).
 *
 * Conserva las funciones del armazón de la V1 (D-029): franja "Sin señal…", Modo demo, "Hay una versión nueva",
 * "N por subir" con sincronización automática, "Salir" (vuelve a "/"). El menú muestra SOLO lo del rol.
 */
import { Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { BRAND } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import { useOutbox } from "@/components/useOutbox";
import { decidirAcceso, organizacionVerificada, rutaRequiereVerificada } from "@/lib/acceso-equipo";
import { applyUpdate, getPwaState, subscribePwa } from "@/lib/pwa";
import { signOut } from "@/lib/supabase-service";
import { BotonEnlace } from "@/ui/v2/Button";
import Icono from "@/ui/v2/Icono";
import { Logo } from "@/ui/v2/marca/Marca";
import { CloudArrowUp, LockSimple, Plus, WifiSlash } from "@/ui/v2/iconos/phosphor";
import { TeamShell } from "@/ui/v2/shells";
import { aterrizajeEquipo, enlacesEquipo, enlacesMovilEquipo, etiquetaRol, fechaLarga } from "./equipo-logica";
import type { ContextoEquipo } from "./contexto";

function usePwa() {
  const [estado, setEstado] = useState(getPwaState);
  useEffect(() => subscribePwa(() => setEstado(getPwaState())), []);
  return estado;
}

/** Mientras llega una pantalla perezosa: texto, sin ruedas giratorias (HANDOFF §5). */
export function CargandoEquipo({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div role="status" className="flex min-h-[40vh] items-center justify-center text-[15px] font-semibold text-noche-texto-2">
      {texto}
    </div>
  );
}

/** Pantalla completa de acceso denegado / verificando (fuera del TeamShell: no hay membresía que mostrar). */
function PantallaAcceso({ children }: { children: ReactNode }) {
  return (
    <div data-tema="noche" className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-noche px-5 py-10 font-texto text-noche-texto">
      <Link to="/" className="flex items-center gap-2.5 text-noche-texto no-underline">
        <Logo tamano={32} />
        <b className="font-display text-[22px] font-bold tracking-[-0.5px]">aleya</b>
      </Link>
      <main id="contenido" tabIndex={-1} className="w-full max-w-md outline-none">
        {children}
      </main>
    </div>
  );
}

export default function ZonaEquipo() {
  const { membership, membershipLoading, online, demo, refreshMembership } = useApp();
  const { pending, syncing, syncNow, lastReport } = useOutbox({ autoSync: true });
  const pwa = usePwa();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [nuevas, setNuevas] = useState(0);

  // Al cambiar de pantalla (sin #ancla), se empieza arriba.
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar de pantalla
  }, [pathname]);

  const salir = useCallback(async () => {
    await signOut();
    await refreshMembership();
    navigate("/");
  }, [navigate, refreshMembership]);

  const definirNuevas = useCallback((n: number) => setNuevas(n), []);

  const acceso = decidirAcceso({ membership, cargando: membershipLoading, requiereVerificada: rutaRequiereVerificada(pathname) });
  const contexto = useMemo<ContextoEquipo | null>(
    () => (membership ? { membership, definirNuevas, porSubir: pending, enLinea: online, sincronizar: (forzar?: boolean) => void syncNow(forzar), sincronizando: syncing, subidos: lastReport?.uploaded ?? 0 } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- syncNow es estable (useCallback)
    [membership, definirNuevas, pending, online, syncing, lastReport],
  );

  if (acceso === "cargando") {
    return (
      <PantallaAcceso>
        <p role="status" className="text-center text-[15px] font-semibold text-noche-texto-2">
          Verificando acceso…
        </p>
      </PantallaAcceso>
    );
  }
  if (acceso === "sin-sesion" || !membership || !contexto) {
    return (
      <PantallaAcceso>
        <div className="flex flex-col items-center gap-3 rounded-[28px] bg-noche-1 p-7 text-center shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
          <span className="text-noche-texto-2">
            <Icono nombre={LockSimple} tamano={32} />
          </span>
          <h1 className="m-0 font-display text-[26px] leading-tight font-bold tracking-[-0.8px]">Acceso para fundaciones</h1>
          <p className="m-0 text-[15px] leading-relaxed text-noche-texto-2">Esta sección es para organizaciones invitadas. Ingresa con el código que llega a tu correo.</p>
          <BotonEnlace to="/ingresar" tamano="grande" className="mt-3">
            Ingresar
          </BotonEnlace>
        </div>
      </PantallaAcceso>
    );
  }

  const menu = { membership, ruta: pathname, hash, nuevas };
  const avisos = (
    <>
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-semaforo-amarillo-fondo px-4 py-2 text-center text-sm font-semibold text-semaforo-amarillo print:hidden">
          <Icono nombre={WifiSlash} tamano={16} />
          Sin señal: puedes seguir usando la app. Lo que guardes se sube solo cuando vuelva la conexión.
        </div>
      )}
      {demo && (
        <div className="bg-noche-2 px-4 py-1.5 text-center text-xs font-semibold text-noche-texto-2 print:hidden">
          Modo demo · datos ficticios guardados solo en este navegador (sin base de datos conectada)
        </div>
      )}
      {pwa.updateReady && (
        <div className="flex items-center justify-center gap-3 bg-noche-seleccion px-4 py-2 text-sm font-semibold text-noche-texto print:hidden">
          Hay una versión nueva de {BRAND.name}.
          <button type="button" onClick={applyUpdate} className="min-h-11 cursor-pointer rounded-xl border-0 bg-durazno-500 px-3 text-[13px] font-semibold text-tinta">
            Actualizar ahora
          </button>
        </div>
      )}
      {pending > 0 && (
        <div className="flex justify-center px-4 pt-3 print:hidden lg:justify-end lg:px-10">
          <button
            type="button"
            onClick={() => void syncNow(true)}
            title="Expedientes guardados en este celular pendientes de subir"
            className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border-0 bg-semaforo-amarillo-fondo px-3 font-texto text-[13px] font-semibold text-semaforo-amarillo"
          >
            <Icono nombre={CloudArrowUp} tamano={16} />
            {syncing ? "Subiendo…" : `${pending} por subir`}
          </button>
        </div>
      )}
    </>
  );

  return (
    <TeamShell
      organizacion={{ nombre: membership.orgName ?? "Curaduría", verificada: organizacionVerificada(membership) }}
      usuario={{ correo: membership.email ?? "Modo demo", rol: etiquetaRol(membership) }}
      enlaces={enlacesEquipo(menu)}
      enlacesMovil={enlacesMovilEquipo(menu)}
      encabezado={fechaLarga(new Date())}
      enLinea={online}
      pendientes={pending}
      onSalir={() => void salir()}
      avisos={avisos}
      accion={
        pathname === "/publicar" ? null : (
          <BotonEnlace to="/publicar" tamano="compacto" icono={<Icono nombre={Plus} tamano={18} />}>
            Publicar animal
          </BotonEnlace>
        )
      }
    >
      <Suspense fallback={<CargandoEquipo />}>
        {acceso === "pendiente" ? (
          <section className="mx-auto max-w-md rounded-[28px] bg-noche-1 p-7 text-center shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
            <h1 className="m-0 font-display text-[24px] leading-tight font-bold tracking-[-0.6px]">Escudo</h1>
            <p className="mt-3 mb-5 text-[15px] leading-relaxed text-noche-texto-2">Tu organización aún está en verificación. Cuando la curaduría la apruebe, tendrás acceso a esta herramienta.</p>
            <BotonEnlace to={aterrizajeEquipo(membership)} variante="secundario">
              Volver a Hoy
            </BotonEnlace>
          </section>
        ) : (
          <Outlet context={contexto} />
        )}
      </Suspense>
    </TeamShell>
  );
}

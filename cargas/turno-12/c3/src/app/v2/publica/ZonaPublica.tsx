/**
 * ZONA PÚBLICA V2 (S5 · D2): armazón de /, /seguimiento, /privacidad y la página
 * "no encontrada", sobre PublicShell (maquetas InicioV4 e InicioMovilV4).
 *
 * Conserva las funciones del armazón de la V1 (PLAN §3.1, precisión f):
 *  - franja "Sin señal…" en ámbar, franja de Modo demo, "Hay una versión nueva · Actualizar ahora";
 *  - "Instalar" y la ayuda de iPhone; "N por subir" con sincronización automática (useOutbox);
 *  - el botón de ciudad con CitySelector (solo Riohacha y Armenia);
 *  - el pie con "Tus datos" → /privacidad.
 * HANDOFF §11: ningún enlace a herramientas internas. El único camino al equipo es
 * "¿Eres de una fundación?" del pie. "Ingresar" en el encabezado solo existe con
 * VITE_UI_V2_PREVIEW (la tarjeta "Persona", D-022); con membresía, el nombre de la organización.
 * El aviso antiestafa se abre solo en la primera visita y se reabre desde "Evita estafas".
 */
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { BRAND } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import CitySelector from "@/components/CitySelector";
import { useOutbox } from "@/components/useOutbox";
import { puedeVerCatalogo } from "@/lib/guarda-test";
import { UI_V2_PREVIEW } from "@/lib/entorno";
import { applyUpdate, getPwaState, isIosSafariWithoutInstall, promptInstall, subscribePwa } from "@/lib/pwa";
import { PublicShell } from "@/ui/v2/shells";
import { BotonEnlace } from "@/ui/v2/Button";
import Dialogo from "@/ui/v2/Dialogo";
import Icono from "@/ui/v2/Icono";
import CaminoACasa from "@/ui/v2/CaminoACasa";
import { Logo } from "@/ui/v2/marca/Marca";
import { ArrowRight, CaretDown, CloudArrowUp, DeviceMobile, MapPin, ShieldCheck, WifiSlash } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { botonPrincipal, enlacesEscritorio, enlacesMovil } from "./navegacion-publica";
import { avisoVisto, marcarAvisoVisto } from "./aviso-logica";
import AvisoEstafas from "./AvisoEstafas";
import { CLASES_CIUDAD } from "./clases-ciudad";
import { zonaV2 } from "../zonas";
import { SECCIONES_INICIO } from "./secciones";
import { SECCIONES_PRIVACIDAD } from "./secciones-privacidad";

function usePwa() {
  const [estado, setEstado] = useState(getPwaState);
  useEffect(() => subscribePwa(() => setEstado(getPwaState())), []);
  return estado;
}

/** Contexto que las páginas públicas usan para reabrir el aviso. */
export type CromadoPublico = "completo" | "sin-menu-inferior" | "enfocado";

export interface ContextoZonaPublica {
  abrirAviso: () => void;
  /** S6 · D3 (D-054): las pantallas del flujo de adopción piden menos cromado (test, formularios). */
  definirCromado: (modo: CromadoPublico) => void;
}

/** Mientras llega una página perezosa: texto, sin ruedas giratorias (HANDOFF §5). */
export function CargandoV2() {
  return (
    <div role="status" className="flex min-h-[40vh] items-center justify-center text-[15px] font-semibold text-texto-3">
      Cargando…
    </div>
  );
}

const ENLACE_PIE = "flex min-h-11 items-center text-tinta no-underline hover:text-laguna-hover lg:min-h-9";

export default function ZonaPublica() {
  const { online, demo, city, setCity, membership, profile } = useApp();
  const { pending, syncing, syncNow } = useOutbox({ autoSync: true });
  const pwa = usePwa();
  const { pathname, hash } = useLocation();
  // Al cambiar de página (sin #ancla), se empieza arriba.
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al cambiar de página
  }, [pathname]);
  const [ayudaIos, setAyudaIos] = useState(false);
  const [ciudadAbierta, setCiudadAbierta] = useState(false);
  // Primera visita: el aviso se abre solo (D2). La bandera se guarda al cerrarlo.
  const [aviso, setAviso] = useState<"primera" | "reabierto" | null>(() => (avisoVisto() ? null : "primera"));
  const [recordatorio, setRecordatorio] = useState(false);
  const [cromado, setCromado] = useState<CromadoPublico>("completo");

  const testCompleto = puedeVerCatalogo(profile);
  const ctx = { ruta: pathname, membresia: Boolean(membership), testCompleto, vistaPrevia: UI_V2_PREVIEW };
  const principal = botonPrincipal(testCompleto);
  const zona = zonaV2(pathname);

  const abrirAviso = useCallback(() => {
    setRecordatorio(false);
    setAviso("reabierto");
  }, []);
  const cerrarAviso = () => {
    if (aviso === "primera") setRecordatorio(true);
    marcarAvisoVisto();
    setAviso(null);
  };
  useEffect(() => {
    if (!recordatorio) return;
    const t = window.setTimeout(() => setRecordatorio(false), 8000);
    return () => window.clearTimeout(t);
  }, [recordatorio]);

  const botonCiudad = (compacto: boolean) => (
    <button
      type="button"
      onClick={() => setCiudadAbierta(true)}
      aria-label={city ? `Ciudad: ${city}. Cambiar` : "Tu ciudad: elegir"}
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-1 rounded-xl border-0 bg-transparent font-texto whitespace-nowrap text-tinta hover:bg-superficie",
        compacto ? "px-2.5 text-sm font-medium" : "gap-1.5 rounded-[14px] px-3 text-[15px] font-medium",
      )}
    >
      <Icono nombre={MapPin} duo acento="durazno-100" tamano={compacto ? 16 : 18} />
      {city ?? "Tu ciudad"}
      <span className="text-texto-3">
        <Icono nombre={CaretDown} tamano={compacto ? 12 : 14} />
      </span>
    </button>
  );

  const pendientes =
    pending > 0 ? (
      <button
        type="button"
        onClick={() => void syncNow(true)}
        title="Expedientes guardados en este celular pendientes de subir"
        className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border-0 bg-ambar-50 px-2.5 text-[13px] font-semibold text-ambar-700"
      >
        <Icono nombre={CloudArrowUp} tamano={16} />
        {syncing ? "Subiendo…" : `${pending} por subir`}
      </button>
    ) : null;

  const instalar =
    pwa.canInstall || isIosSafariWithoutInstall() ? (
      <button
        type="button"
        onClick={() => (pwa.canInstall ? void promptInstall() : setAyudaIos((v) => !v))}
        aria-expanded={pwa.canInstall ? undefined : ayudaIos}
        className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border-0 bg-laguna-50 px-2.5 text-[13px] font-semibold text-laguna-900"
      >
        <Icono nombre={DeviceMobile} tamano={16} />
        Instalar
      </button>
    ) : null;

  // Encabezado: con membresía, la organización (→ /panel); con PREVIEW, "Ingresar" (Persona, demostración).
  const cuenta = membership ? (
    <Link to="/panel" className="flex min-h-11 max-w-48 items-center truncate rounded-[14px] px-3 text-[15px] font-semibold text-tinta no-underline hover:bg-superficie">
      {membership.orgName ?? "Mi refugio"}
    </Link>
  ) : UI_V2_PREVIEW ? (
    <Link to="/ingresar" className="flex min-h-11 items-center rounded-[14px] px-4 text-[15px] font-semibold text-tinta no-underline shadow-[inset_0_0_0_1px_var(--color-linea)] hover:bg-superficie lg:shadow-none">
      Ingresar
    </Link>
  ) : null;

  const avisos = (
    <>
      {!online && (
        <div role="status" className="flex items-center justify-center gap-2 bg-ambar-50 px-4 py-2 text-center text-sm font-semibold text-ambar-700 print:hidden">
          <Icono nombre={WifiSlash} tamano={16} />
          Sin señal: puedes seguir usando la app. Lo que guardes se sube solo cuando vuelva la conexión.
        </div>
      )}
      {demo && (
        <div className="bg-durazno-100 px-4 py-1.5 text-center text-xs font-semibold text-durazno-100-texto print:hidden">
          Modo demo · datos ficticios guardados solo en este navegador (sin base de datos conectada)
        </div>
      )}
      {pwa.updateReady && (
        <div className="flex items-center justify-center gap-3 bg-laguna-50 px-4 py-2 text-sm font-semibold text-laguna-900 print:hidden">
          Hay una versión nueva de {BRAND.name}.
          <button type="button" onClick={applyUpdate} className="min-h-11 cursor-pointer rounded-xl border-0 bg-laguna-700 px-3 text-[13px] font-semibold text-blanco">
            Actualizar ahora
          </button>
        </div>
      )}
      {ayudaIos && (
        <p className="m-0 bg-laguna-50 px-4 py-2 text-center text-xs text-laguna-900">
          En iPhone: toca el botón <strong>Compartir</strong> de Safari y luego <strong>“Agregar a inicio”</strong>.
        </p>
      )}
    </>
  );

  const franja = (
    <div className="mx-auto flex min-h-9 max-w-[1240px] items-center justify-center gap-1.5 px-5 text-[13px] lg:min-h-10 lg:gap-2.5 lg:px-12 lg:text-sm">
      <span className="text-laguna-900-acento">
        <Icono nombre={ShieldCheck} tamano={14} />
      </span>
      <span className="lg:hidden">Nunca te pediremos dinero.</span>
      <span className="hidden lg:inline">{BRAND.name} nunca te pedirá dinero por adoptar.</span>
      <button type="button" onClick={abrirAviso} className="flex min-h-9 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-texto text-[13px] font-semibold text-blanco lg:text-sm">
        <span className="lg:hidden">Evita estafas</span>
        <span className="hidden lg:inline">Cómo evitar estafas</span>
        <span className="hidden lg:inline-flex">
          <Icono nombre={ArrowRight} tamano={14} />
        </span>
      </button>
    </div>
  );

  const acciones = (
    <div className="flex items-center gap-1">
      {pendientes}
      {instalar}
      {botonCiudad(false)}
      {cuenta}
      <BotonEnlace to={principal.a} tamano="compacto" className="ml-1 rounded-[14px] px-[18px]" iconoFinal={<Icono nombre={ArrowRight} tamano={16} />}>
        {principal.corto}
      </BotonEnlace>
    </div>
  );
  const accionesMovil = (
    <div className="flex items-center gap-1">
      {pendientes}
      {instalar}
      {botonCiudad(true)}
      {/* La cuenta no va en el encabezado móvil: el 4.º ítem del menú inferior ya lleva a /panel o a /ingresar. */}
    </div>
  );

  const pie = (
    <footer className="mt-10 border-t-0 border-linea lg:mt-[120px] lg:border-t">
      <div className="mx-auto hidden max-w-[1240px] grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-10 px-12 pt-14 pb-8 lg:grid">
        <div className="flex flex-col gap-3.5">
          <span className="flex items-center gap-2.5">
            <Logo tamano={30} />
            <b className="font-display text-[21px] font-bold tracking-[-0.5px]">aleya</b>
          </span>
          <span className="max-w-80 text-[15px] leading-relaxed text-texto-2">Adopción responsable en Riohacha y Armenia. Con el corazón y con la cabeza.</span>
        </div>
        <nav aria-label="Adoptar" className="flex flex-col gap-0.5 text-[15px]">
          <b className="mb-2 text-[13px] font-semibold tracking-[0.3px] text-texto-3">Adoptar</b>
          <Link to="/test" className={ENLACE_PIE}>
            Hacer el test
          </Link>
          <Link to="/#como" className={ENLACE_PIE}>
            Cómo funciona
          </Link>
          <Link to="/seguimiento" className={ENLACE_PIE}>
            Guía
          </Link>
        </nav>
        <nav aria-label="Ayuda" className="flex flex-col gap-0.5 text-[15px]">
          <b className="mb-2 text-[13px] font-semibold tracking-[0.3px] text-texto-3">Ayuda</b>
          <button type="button" onClick={abrirAviso} className={cn(ENLACE_PIE, "cursor-pointer border-0 bg-transparent p-0 text-left font-texto text-[15px]")}>
            Evita estafas
          </button>
          <Link to="/privacidad" className={ENLACE_PIE}>
            Tus datos
          </Link>
          <Link to="/#faq" className={ENLACE_PIE}>
            Preguntas
          </Link>
        </nav>
        <nav aria-label="Equipo" className="flex flex-col gap-0.5 text-[15px]">
          <b className="mb-2 text-[13px] font-semibold tracking-[0.3px] text-texto-3">Equipo</b>
          <Link to="/ingresar" className={ENLACE_PIE} data-enlace="equipo">
            ¿Eres de una fundación?
          </Link>
        </nav>
      </div>
      <div className="mx-auto hidden max-w-[1240px] px-12 pb-10 lg:block">
        <div className="flex justify-between border-t border-linea pt-6 text-sm text-texto-3">
          <span>© {BRAND.name} · Hecho en Colombia</span>
          <span>Riohacha · Armenia</span>
        </div>
      </div>
      {/* Celular (< 1024 px) */}
      <div className="flex flex-col gap-3 px-5 pt-10 pb-6 text-sm text-texto-3 lg:hidden">
        <span className="flex items-center gap-2 text-tinta">
          <Logo tamano={24} />
          <b className="font-display text-[17px] font-bold">aleya</b>
        </span>
        <span>Adopción responsable en Riohacha y Armenia.</span>
        <nav aria-label="Ayuda y equipo" className="flex flex-wrap gap-x-[18px] gap-y-1">
          <button type="button" onClick={abrirAviso} className="flex min-h-11 cursor-pointer items-center border-0 bg-transparent p-0 font-texto text-sm text-tinta underline">
            Evita estafas
          </button>
          <Link to="/privacidad" className="flex min-h-11 items-center text-tinta underline">
            Tus datos
          </Link>
          <Link to="/ingresar" className="flex min-h-11 items-center text-tinta underline" data-enlace="equipo">
            ¿Eres de una fundación?
          </Link>
        </nav>
      </div>
    </footer>
  );

  let camino: ReactNode = null;
  if (zona === "inicio") camino = <CaminoACasa secciones={SECCIONES_INICIO} minutos={3} />;
  else if (zona === "privacidad") camino = <CaminoACasa secciones={SECCIONES_PRIVACIDAD} minutos={6} />;

  const contexto: ContextoZonaPublica = { abrirAviso, definirCromado: setCromado };

  return (
    <PublicShell
      enlaces={enlacesEscritorio(ctx)}
      enlacesMovil={enlacesMovil(ctx)}
      acciones={acciones}
      accionesMovil={accionesMovil}
      avisos={avisos}
      aviso={franja}
      bajoEncabezado={camino}
      pie={pie}
      cromado={cromado}
    >
      <Suspense fallback={<CargandoV2 />}>
        <Outlet context={contexto} />
      </Suspense>
      <Dialogo
        abierto={aviso !== null}
        onCerrar={cerrarAviso}
        calida
        antetitulo="Antes de empezar"
        titulo="Adoptar en Aleya es gratis."
        icono={<Icono nombre={ShieldCheck} duo acento="salvia-100" tamano={28} />}
        pie={<AvisoEstafas.Pie onEntendido={cerrarAviso} />}
      >
        <AvisoEstafas />
      </Dialogo>
      <Dialogo abierto={ciudadAbierta} onCerrar={() => setCiudadAbierta(false)} titulo="Tu ciudad">
        <div className="pb-6">
          <CitySelector
            value={city}
            onChange={(c) => {
              setCity(c);
              setCiudadAbierta(false);
            }}
            label="Elige tu ciudad (operamos solo en estas dos):"
            v2={CLASES_CIUDAD}
          />
        </div>
      </Dialogo>
      {recordatorio && (
        <div
          role="status"
          className="fixed right-3 bottom-24 left-3 z-30 flex items-center gap-3 rounded-[20px] bg-tinta py-3 pr-3 pl-3.5 text-blanco shadow-sombra-2 md:right-auto md:bottom-9 md:left-12 md:max-w-[560px] md:gap-3.5 md:pl-[18px]"
        >
          <span className="text-blanco">
            <Icono nombre={ShieldCheck} tamano={22} />
          </span>
          <span className="flex-1 text-[15px] leading-snug">
            <span className="md:hidden">Siempre está en “Evita estafas”, al final de cada pantalla.</span>
            <span className="hidden md:inline">Siempre lo encuentras en “Evita estafas”, arriba y al final de cada pantalla.</span>
          </span>
          <button type="button" onClick={abrirAviso} className="min-h-11 flex-none cursor-pointer rounded-[14px] border-0 bg-durazno-500 px-4 font-texto text-[15px] font-semibold text-tinta">
            <span className="md:hidden">Ver</span>
            <span className="hidden md:inline">Ver de nuevo</span>
          </button>
        </div>
      )}
    </PublicShell>
  );
}

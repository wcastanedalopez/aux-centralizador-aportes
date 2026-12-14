/**
 * SHELLS de la V2 (HANDOFF §7 y §11): PublicShell (tema día) y TeamShell (tema noche).
 * Ponen data-tema, el salto al contenido, el encabezado, el <main> y el menú.
 * No deciden permisos: las guardas de ruta (RequireMembership, RequiereTest) siguen
 * siendo las de la V1 y se aplican en las pantallas (D2–D4).
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import Icono from "./Icono";
import EstadoConexion from "./EstadoConexion";
import { BottomNav, TopBar, type EnlaceNav } from "./navegacion";
import { Buildings, HourglassMedium, SealCheck, SignOut } from "./iconos/phosphor";
import { Logo } from "./marca/Marca";
import { cn } from "./cn";

function SaltarAlContenido() {
  return (
    <a
      href="#contenido"
      // S5 · D2: Chrome no mueve el foco con un salto a #ancla; se lleva el foco al <main> a mano.
      onClick={(e) => {
        const main = document.getElementById("contenido");
        if (!main) return;
        e.preventDefault();
        main.focus();
        main.scrollIntoView?.();
      }}
      className="sr-only z-50 rounded-[14px] bg-tinta px-4 py-3 font-semibold text-blanco focus:not-sr-only focus:fixed focus:top-3 focus:left-3 noche:bg-noche-texto noche:text-noche"
    >
      Saltar al contenido
    </a>
  );
}

export interface PublicShellProps {
  enlaces: readonly EnlaceNav[];
  /** Menú inferior del celular; por defecto, los mismos enlaces. */
  enlacesMovil?: readonly EnlaceNav[];
  acciones?: ReactNode;
  accionesMovil?: ReactNode;
  /** Franja superior (p. ej. "Aleya nunca te pedirá dinero por adoptar."). */
  aviso?: ReactNode;
  /** Franjas de la V1 que se conservan encima de todo (sin señal, Modo demo, versión nueva): S5 · D2. */
  avisos?: ReactNode;
  /** Indicador de lectura (CaminoACasa) u otra pieza bajo el encabezado. */
  bajoEncabezado?: ReactNode;
  pie?: ReactNode;
  /**
   * Cromado de la pantalla (S6 · D3, HANDOFF §7: "nunca en el test ni en formularios").
   *  - "completo" (por defecto): franja, TopBar, pie y menú inferior.
   *  - "sin-menu-inferior": todo menos el menú inferior (la Ficha en celular lleva su propia barra fija).
   *  - "enfocado": sin franja, TopBar, pie ni menú: la pantalla pinta su propia barra y su pie fijo.
   * Los avisos de estado (sin señal, Modo demo, versión nueva) y el salto al contenido siempre están.
   */
  cromado?: "completo" | "sin-menu-inferior" | "enfocado";
  children: ReactNode;
}

/** Zona pública: tema día, TopBar arriba y BottomNav abajo en celular. */
export function PublicShell({ enlaces, enlacesMovil, acciones, accionesMovil, aviso, avisos, bajoEncabezado, pie, cromado = "completo", children }: PublicShellProps) {
  const enfocado = cromado === "enfocado";
  return (
    <div data-tema="dia" className="flex min-h-dvh flex-col bg-papel font-texto text-tinta">
      <SaltarAlContenido />
      {avisos}
      {!enfocado && aviso && <div className="bg-laguna-900 text-sm text-laguna-100">{aviso}</div>}
      {!enfocado && <TopBar enlaces={enlaces} acciones={acciones} accionesMovil={accionesMovil} />}
      {!enfocado && bajoEncabezado}
      <main id="contenido" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      {!enfocado && pie}
      {cromado === "completo" && <BottomNav enlaces={enlacesMovil ?? enlaces} variante="publico" />}
    </div>
  );
}

export interface OrganizacionShell {
  nombre: string;
  verificada: boolean;
}

export interface UsuarioShell {
  /** Lo que muestra la membresía real: el correo (no hay nombre, PLAN §4.3). */
  correo: string;
  /** Rol real: Fundación, Curaduría o Administración. */
  rol: string;
}

export interface TeamShellProps {
  organizacion: OrganizacionShell;
  enlaces: readonly EnlaceNav[];
  /** Menú inferior del celular (5 ítems, "Publicar" al centro con destacado). */
  enlacesMovil?: readonly EnlaceNav[];
  usuario: UsuarioShell;
  /** Sin esta función no hay botón "Salir" (escritorio y celular). */
  onSalir?: () => void;
  /** Acción principal de la barra superior (p. ej. "Publicar animal"). */
  accion?: ReactNode;
  /** Texto a la izquierda de la barra superior (fecha). */
  encabezado?: ReactNode;
  /** Estado de conexión fijo (galería); sin él, escucha navigator.onLine. */
  enLinea?: boolean;
  pendientes?: number;
  /** Avisos de la V1 que se conservan (cola, PWA, conexión): D-029. */
  avisos?: ReactNode;
  children: ReactNode;
}

function iniciales(correo: string): string {
  const base = correo.split("@")[0] ?? "";
  const partes = base.split(/[._+-]+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? partes[0]?.[1] ?? "")).toUpperCase() || "?";
}

function Sello({ verificada }: { verificada: boolean }) {
  return verificada ? (
    <span className="flex items-center gap-1 text-xs font-semibold text-semaforo-verde">
      <Icono nombre={SealCheck} tamano={13} />
      Verificada
    </span>
  ) : (
    <span className="flex items-center gap-1 text-xs font-semibold text-semaforo-amarillo">
      <Icono nombre={HourglassMedium} tamano={13} />
      Verificación pendiente
    </span>
  );
}

/** Zona del equipo: tema noche, menú lateral de 256 px en escritorio y menú inferior de 5 en celular. */
export function TeamShell({ organizacion, enlaces, enlacesMovil, usuario, onSalir, accion, encabezado, enLinea, pendientes, avisos, children }: TeamShellProps) {
  return (
    <div data-tema="noche" className="flex min-h-dvh bg-noche font-texto text-noche-texto">
      <SaltarAlContenido />
      <aside className="sticky top-0 hidden h-dvh w-64 flex-none flex-col gap-[22px] border-r border-noche-linea pt-6 pr-4 pb-5 pl-6 lg:flex">
        <Link to="/" className="flex items-center gap-2.5 text-noche-texto no-underline">
          <Logo tamano={30} />
          <b className="font-display text-[21px] font-bold tracking-[-0.5px]">aleya</b>
          <span className="rounded-lg bg-noche-capa px-2 py-[3px] text-xs font-semibold text-noche-texto-2">Equipo</span>
        </Link>
        <div className="flex items-center gap-2.5 rounded-2xl bg-noche-1 p-3 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
          <span className="flex size-9 flex-none items-center justify-center rounded-[11px] bg-laguna-700 text-blanco">
            <Icono nombre={Buildings} tamano={18} />
          </span>
          <span className="flex min-w-0 flex-col">
            <b className="truncate text-sm font-semibold">{organizacion.nombre}</b>
            <Sello verificada={organizacion.verificada} />
          </span>
        </div>
        <nav aria-label="Zona de la fundación" className="flex flex-col gap-0.5">
          {enlaces.map((e) => (
            <Link
              key={e.a}
              to={e.a}
              aria-current={e.actual ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] no-underline",
                e.actual ? "bg-noche-capa font-semibold text-noche-texto" : "font-medium text-noche-texto-2 hover:bg-noche-2",
              )}
            >
              {e.actual && <span aria-hidden="true" className="absolute top-2.5 bottom-2.5 -left-3 w-[3px] rounded-sm bg-durazno-500" />}
              <Icono nombre={e.icono} tamano={20} />
              {e.etiqueta}
              {e.contador ? (
                <span className="ml-auto flex h-[22px] min-w-[22px] items-center justify-center rounded-[11px] bg-durazno-500 px-1.5 text-xs font-bold text-tinta">
                  <span className="sr-only">, nuevas: </span>
                  {e.contador}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 border-t border-noche-linea pt-4">
          <span aria-hidden="true" className="flex size-9 flex-none items-center justify-center rounded-full bg-durazno-100 font-display text-[13px] font-bold text-tinta">
            {iniciales(usuario.correo)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-sm font-semibold">{usuario.correo}</b>
            <span className="text-xs text-noche-texto-3">{usuario.rol}</span>
          </span>
          {onSalir && (
            <button type="button" onClick={onSalir} aria-label="Salir" data-accion="salir" className="flex size-11 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent text-noche-texto-2 hover:bg-noche-2">
              <Icono nombre={SignOut} tamano={18} />
            </button>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Celular: logo y "Salir" (S7 · D4: el menú del equipo también sale en celular); debajo, la organización y la conexión */}
        <header className="border-b border-noche-linea px-5 lg:hidden">
          <div className="flex min-h-[60px] items-center gap-2">
            <Link to="/" className="flex flex-1 items-center gap-2 text-noche-texto no-underline">
              <Logo tamano={28} />
              <b className="font-display text-lg font-bold">aleya</b>
              <span className="rounded-lg bg-noche-capa px-2 py-[3px] text-xs font-semibold text-noche-texto-2">Equipo</span>
            </Link>
            {onSalir && (
              <button
                type="button"
                onClick={onSalir}
                data-accion="salir"
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-0 bg-noche-2 px-3 font-texto text-[15px] font-semibold text-noche-texto"
              >
                <Icono nombre={SignOut} tamano={18} />
                Salir
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-3">
            <span className="flex min-w-0 items-center gap-2 text-sm">
              <b className="max-w-[190px] truncate font-semibold">{organizacion.nombre}</b>
              <Sello verificada={organizacion.verificada} />
            </span>
            <EstadoConexion enLinea={enLinea} pendientes={pendientes} />
          </div>
        </header>
        {/* Escritorio: barra superior con el estado de conexión y la acción principal */}
        <div className="hidden items-center gap-4 px-10 pt-7 lg:flex">
          <span className="text-[15px] text-noche-texto-2">{encabezado}</span>
          <span className="flex-1" />
          <EstadoConexion enLinea={enLinea} pendientes={pendientes} />
          {accion}
        </div>
        {avisos}
        <main id="contenido" tabIndex={-1} className="flex-1 px-5 pt-5 pb-12 outline-none lg:px-10 lg:pt-7">
          {children}
        </main>
        <BottomNav enlaces={enlacesMovil ?? enlaces} variante="equipo" etiqueta="Zona de la fundación" />
      </div>
    </div>
  );
}

/**
 * HOY + SOLICITUDES (FundacionV4 · FundacionMovilV4) en /panel, con TODAS las herramientas de la V1 restiladas (D-029).
 *  - "Hoy": solo cifras reales (solicitudes nuevas y en verde, de listApplications; animales por subir de la bandeja local).
 *  - Semáforo: el puntaje se RE-CALCULA aquí con evaluate() desde las respuestas (anti-manipulación). Filtros Todas · Verde ·
 *    Amarillo · Rojo · Gestionados. Maestro–detalle en escritorio; en celular, el detalle abre en una hoja inferior.
 *  - Se omiten (sin backend, HANDOFF §10): tareas, pausa, necesidades, evidencia, equipo, animales y la variante "Voluntariado".
 *  - Organización pendiente: aviso de verificación y sin Escudo (el menú ya no lo ofrece).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import { type City } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import CitySelector from "@/components/CitySelector";
import { listApplications, setApplicationStatus } from "@/lib/supabase-service";
import { bandejaDe, contarBandejas, evaluate, resumenHoy, type Bandeja } from "@/lib/triaje";
import type { ApplicationRecord, ApplicationStatus } from "@/lib/types";
import Card from "@/ui/v2/Card";
import { ChipFiltro } from "@/ui/v2/Chip";
import Dialogo from "@/ui/v2/Dialogo";
import Icono from "@/ui/v2/Icono";
import { CloudArrowUp, ClipboardText, Info } from "@/ui/v2/iconos/phosphor";
import type { ClasesCiudadV2 } from "@/components/CitySelector";
import { useMediaQuery } from "../adopcion/media";
import { useContextoEquipo } from "./contexto";
import { avisoVerificacion, ciudadTexto, saludoHoy } from "./equipo-logica";
import DetalleSolicitud from "./DetalleSolicitud";
import ListaSemaforo from "./ListaSemaforo";

type Filtro = "TODAS" | Bandeja;
const FILTROS: Array<{ id: Filtro; etiqueta: string }> = [
  { id: "TODAS", etiqueta: "Todas" },
  { id: "VERDE", etiqueta: "Verde" },
  { id: "AMARILLO", etiqueta: "Amarillo" },
  { id: "ROJO", etiqueta: "Rojo" },
  { id: "GESTIONADOS", etiqueta: "Gestionados" },
];

const CLASES_CIUDAD_NOCHE: ClasesCiudadV2 = {
  leyenda: "mb-2 text-[13px] font-semibold text-noche-texto-2",
  grupo: "grid grid-cols-2 gap-2",
  opcion: "flex min-h-11 cursor-pointer items-center justify-center rounded-[14px] border-0 px-4 font-texto",
  activa: "bg-noche-texto text-noche",
  inactiva: "bg-noche-2 text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)] hover:bg-noche-seleccion",
  nombre: "text-[15px] font-semibold",
  detalle: "sr-only",
};

function Cifra({ icono, valor, etiqueta, apoyo }: { icono: typeof ClipboardText; valor: number; etiqueta: string; apoyo: string }) {
  return (
    <Card como="li" radio={24} className="flex items-center gap-3.5 p-4">
      <span className="flex size-11 flex-none items-center justify-center rounded-[14px] bg-noche-2 text-noche-texto-2">
        <Icono nombre={icono} duo tamano={24} />
      </span>
      <span className="flex min-w-0 flex-col">
        <b className="font-display text-[28px] leading-none font-bold tabular-nums">{valor}</b>
        <span className="text-sm font-semibold">{etiqueta}</span>
        <span className="text-[13px] text-noche-texto-3">{apoyo}</span>
      </span>
    </Card>
  );
}

export default function FundacionV2() {
  const { membership, definirNuevas, porSubir } = useContextoEquipo();
  const { city: ciudadActiva } = useApp();
  const { hash } = useLocation();
  const [apps, setApps] = useState<ApplicationRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [ciudad, setCiudad] = useState<City>(ciudadActiva ?? "Riohacha");
  const [filtro, setFiltro] = useState<Filtro>("TODAS");
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const escritorio = useMediaQuery("(min-width: 1024px)");
  const seccion = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let vivo = true;
    listApplications()
      .then((l) => {
        if (!vivo) return;
        setApps(l);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!vivo) return;
        setError(e instanceof Error ? e.message : "Error cargando solicitudes.");
        setApps([]);
      });
    return () => {
      vivo = false;
    };
  }, [recarga]);

  const evaluadas = useMemo(() => (apps ?? []).filter((a) => a.petCity === ciudad).map(evaluate), [apps, ciudad]);
  const conteo = useMemo(() => contarBandejas(evaluadas), [evaluadas]);
  const hoy = resumenHoy(conteo);
  useEffect(() => definirNuevas(hoy.nuevas), [hoy.nuevas, definirNuevas]);

  const visibles = useMemo(
    () =>
      evaluadas
        .filter((e) => (filtro === "TODAS" ? bandejaDe(e) !== "GESTIONADOS" : bandejaDe(e) === filtro))
        .sort((a, b) => b.match.score - a.match.score),
    [evaluadas, filtro],
  );
  const elegida = visibles.find((e) => e.app.id === seleccionId) ?? visibles[0] ?? null;

  // "Solicitudes" del menú lleva a /panel#solicitudes: baja a la lista y le da el foco.
  useEffect(() => {
    if (hash === "#solicitudes") {
      seccion.current?.scrollIntoView?.();
      seccion.current?.focus({ preventScroll: true });
    }
  }, [hash, apps]);

  const cambiarEstado = useCallback(async (id: string, estado: ApplicationStatus) => {
    await setApplicationStatus(id, estado);
    setRecarga((k) => k + 1);
  }, []);

  const aviso = avisoVerificacion(membership);
  const elegir = (id: string) => {
    setSeleccionId(id);
    if (!escritorio) setHojaAbierta(true);
  };
  const conteoFiltro = (f: Filtro) => (f === "TODAS" ? hoy.nuevas : conteo[f]);

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6">
      <h1 className="m-0 font-display text-[32px] leading-[1.05] font-bold tracking-[-1.2px] break-words lg:text-[44px] lg:tracking-[-1.6px]">{saludoHoy(membership)}</h1>

      {aviso && (
        <div role="note" className="flex items-start gap-3 rounded-[22px] bg-semaforo-amarillo-fondo p-4 text-semaforo-amarillo">
          <Icono nombre={Info} tamano={22} />
          <span className="flex flex-col gap-1 text-[15px]">
            <b>{aviso.titulo}</b>
            <span>{aviso.detalle}</span>
            <span>{aviso.escudo}</span>
          </span>
        </div>
      )}

      <ul aria-label="Hoy" className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
        <Cifra icono={ClipboardText} valor={hoy.nuevas} etiqueta="Solicitudes nuevas" apoyo={`${hoy.enVerde} en verde`} />
        <Cifra icono={CloudArrowUp} valor={porSubir} etiqueta="Animales por subir" apoyo="Se suben solas al volver la conexión" />
      </ul>

      <section ref={seccion} id="solicitudes" tabIndex={-1} aria-labelledby="sol-t" className="flex flex-col gap-4 outline-none">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-[640px] flex-col gap-1">
            <h2 id="sol-t" className="m-0 font-display text-[22px] font-bold tracking-[-0.5px]">
              Por revisar
            </h2>
            <p className="m-0 text-sm text-noche-texto-2">El puntaje se recalcula en tu celular desde las respuestas: nadie puede falsificar un “verde”.</p>
          </div>
          <div className="w-full lg:w-72">
            <CitySelector value={ciudad} onChange={setCiudad} label="Ciudad" compact v2={CLASES_CIUDAD_NOCHE} />
          </div>
        </div>

        <div role="group" aria-label="Filtrar por semáforo" className="flex flex-wrap gap-2">
          {FILTROS.map((f) => (
            <ChipFiltro key={f.id} activo={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.etiqueta}
              <span className="font-bold tabular-nums">{conteoFiltro(f.id)}</span>
            </ChipFiltro>
          ))}
        </div>

        {error && (
          <p role="alert" className="m-0 rounded-2xl bg-semaforo-rojo-fondo p-3 text-sm font-semibold text-semaforo-rojo">
            {error}
          </p>
        )}
        {apps === null && (
          <p role="status" className="m-0 py-8 text-center text-[15px] text-noche-texto-2">
            Cargando solicitudes…
          </p>
        )}
        {apps !== null && visibles.length === 0 && (
          <Card radio={24} className="p-6 text-center text-[15px] text-noche-texto-2">
            No hay solicitudes en esta bandeja para {ciudadTexto(ciudad)}.
          </Card>
        )}

        {visibles.length > 0 && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <ListaSemaforo items={visibles} seleccionId={elegida?.app.id ?? null} alElegir={elegir} />
            {escritorio && elegida && (
              <aside aria-label="Detalle de la solicitud" className="sticky top-6 rounded-[28px] bg-noche-1 p-6 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
                <DetalleSolicitud key={elegida.app.id} e={elegida} alCambiarEstado={cambiarEstado} />
              </aside>
            )}
          </div>
        )}
      </section>

      {!escritorio && elegida && (
        <Dialogo abierto={hojaAbierta} onCerrar={() => setHojaAbierta(false)} variante="hoja" titulo="Detalle de la solicitud">
          <div className="pb-6">
            <DetalleSolicitud key={elegida.app.id} e={elegida} alCambiarEstado={cambiarEstado} />
          </div>
        </Dialogo>
      )}
    </div>
  );
}

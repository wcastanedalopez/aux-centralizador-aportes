/**
 * PUBLICAR V2 (PublicarV4 · PublicarMovilV4) en /publicar — el expediente del animal en 45 segundos, sin señal (D-028).
 * Local-first, igual que la V1: al guardar, el expediente y sus fotos (≤ 3, comprimidas en el celular a < 38 KB, sin EXIF)
 * entran a la bóveda IndexedDB (savePetToOutbox) y se suben solos cuando hay señal (syncNow). Las fotos NUNCA van a
 * el almacenamiento de texto; el borrador de texto va a safe-storage. La ciudad es la de la organización (no se escoge aquí).
 * La lógica es la MISMA de la V1 (src/lib/publicar-borrador.ts). Conserva los 5 sliders, el estado, los arquetipos, las
 * etiquetas rápidas y el selector de organización de curaduría. La vista previa es solo interfaz (no guarda nada).
 * Sin "Desparasitado", sin "Guardar borrador", sin "Con otros perros", sin 3 anchos/object-position: PENDIENTES (ADR + esquema).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/app/AppContext";
import { CITY_INFO } from "@/config/brand";
import { ARCHETYPES, PET_DIMENSION_COPY, QUICK_TAGS } from "@/data/quick-tags";
import { newId } from "@/lib/ids";
import { compressPhotosSequentially, type CompressedPhoto } from "@/lib/image-compressor";
import { listJobs, onOutboxChange, storageEstimate, type OutboxJob } from "@/lib/offline-vault";
import {
  alternarEtiqueta,
  armarBorradorAnimal,
  BORRADOR_VACIO,
  CLAVE_BORRADOR,
  ETAPAS_EDAD,
  etiquetaCiudad,
  historiaAutomatica,
  MAX_FOTOS,
  organizacionElegida,
  puedeGuardarAnimal,
  type BorradorTexto,
} from "@/lib/publicar-borrador";
import { readJSON, removeKey, writeJSON } from "@/lib/safe-storage";
import { listOrganizations, savePetToOutbox, type PetDraft } from "@/lib/supabase-service";
import { DIMENSIONS, type OrganizationOption, type PetSize, type PetStatus } from "@/lib/types";
import Button from "@/ui/v2/Button";
import Chip from "@/ui/v2/Chip";
import Field from "@/ui/v2/Field";
import Icono from "@/ui/v2/Icono";
import Interruptor from "@/ui/v2/Interruptor";
import { Camera, CameraPlus, Check, CloudArrowUp, WarningCircle, X } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { useContextoEquipo } from "./contexto";
import { ciudadTexto } from "./equipo-logica";
import RevisarFoto from "./RevisarFoto";
import { esPortadaBloqueada } from "./revisar-foto-cliente";

const ESTADOS: Array<{ id: PetStatus; etiqueta: string }> = [
  { id: "DISPONIBLE_ADOPCION", etiqueta: "Listo para adopción" },
  { id: "EN_RECUPERACION_APADRINABLE", etiqueta: "En recuperación: busca padrinos" },
  { id: "URGENTE_HOGAR_PASO", etiqueta: "Urgente: hogar de paso" },
];
const TAMANOS: Array<{ id: PetSize; etiqueta: string }> = [
  { id: "PEQUENO", etiqueta: "Pequeño" },
  { id: "MEDIANO", etiqueta: "Mediano" },
  { id: "GRANDE", etiqueta: "Grande" },
];

type FotoLocal = CompressedPhoto & { preview: string };

function Opcion({ activa, onClick, children, className }: { activa: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activa}
      onClick={onClick}
      className={cn(
        "min-h-11 cursor-pointer rounded-[14px] border-0 px-4 py-2 font-texto text-[15px] font-semibold",
        activa ? "bg-noche-texto text-noche" : "bg-noche-2 text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Grupo({ nombre, children, className }: { nombre: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="radiogroup" aria-label={nombre} className={cn("flex flex-wrap gap-2", className)}>
      {children}
    </div>
  );
}

function Panel({ id, titulo, apoyo, children }: { id: string; titulo: string; apoyo?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-[28px] bg-noche-1 p-5 shadow-[inset_0_0_0_1px_var(--color-noche-linea)] lg:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="m-0 font-display text-[20px] font-bold tracking-[-0.4px]">
          {titulo}
        </h2>
        {apoyo && <span className="text-[13px] text-noche-texto-3">{apoyo}</span>}
      </div>
      {children}
    </section>
  );
}

/** Cola "En espera": qué expedientes esperan señal, cuántos intentos llevan y por qué fallaron (transparencia, como la V1). */
function ColaEnEspera({ enLinea, sincronizando, alSubir, subidos }: { enLinea: boolean; sincronizando: boolean; alSubir: () => void; subidos: number }) {
  const [trabajos, setTrabajos] = useState<OutboxJob<PetDraft>[]>([]);
  const [espacio, setEspacio] = useState<{ usedMB: number; quotaMB: number } | null>(null);

  useEffect(() => {
    const cargar = () => {
      listJobs<PetDraft>().then(setTrabajos).catch(() => setTrabajos([]));
      storageEstimate().then(setEspacio);
    };
    cargar();
    return onOutboxChange(cargar);
  }, []);

  return (
    <section aria-labelledby="publicar-cola" className="flex flex-col gap-3 rounded-[28px] bg-noche-1 p-5 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="publicar-cola" className="m-0 flex items-center gap-2 font-display text-[18px] font-bold">
          <Icono nombre={CloudArrowUp} tamano={20} className="text-laguna-clara" /> En espera ({trabajos.length})
        </h2>
        <Button variante="secundario" tamano="compacto" disabled={sincronizando || trabajos.length === 0 || !enLinea} onClick={alSubir}>
          {sincronizando ? "Subiendo…" : "Subir ahora"}
        </Button>
      </div>
      {trabajos.length === 0 ? (
        <p className="m-0 text-[15px] text-noche-texto-2">Todo está subido.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {trabajos.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-noche-2 p-3 text-[15px]">
              <span>
                <strong>{j.payload.name}</strong> · {j.photos.length} foto(s) · {Math.round(j.photos.reduce((a, p) => a + p.blob.size, 0) / 1024)} KB
                {j.lastError && <span className="block text-[13px] text-semaforo-amarillo">Último error: {j.lastError}</span>}
              </span>
              <Chip tono={j.status === "ERROR" ? "ambar" : "neutro"}>{j.status === "ERROR" ? `Reintento #${j.attempts}` : j.status === "SUBIENDO" ? "Subiendo…" : "Esperando señal"}</Chip>
            </li>
          ))}
        </ul>
      )}
      {subidos > 0 && <p className="m-0 text-[13px] text-semaforo-verde">Se subieron {subidos} expediente(s) en la última sincronización.</p>}
      {espacio && (
        <p className="m-0 text-[13px] text-noche-texto-3">
          Espacio usado por la app en este celular: {espacio.usedMB} MB de {espacio.quotaMB} MB disponibles
        </p>
      )}
    </section>
  );
}

/** Vista previa en vivo: SOLO interfaz (nada se guarda). */
function VistaPrevia({ d, org, historia, foto }: { d: BorradorTexto; org: OrganizationOption | null; historia: string; foto: string | null }) {
  const etapa = ETAPAS_EDAD.find((e) => e.months === d.ageMonths)?.label ?? "";
  return (
    <article aria-label="Así se verá la tarjeta" className="flex flex-col gap-3 rounded-[28px] bg-noche-1 p-4 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
      <p className="m-0 text-[13px] font-semibold text-noche-texto-3">Así se verá</p>
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[22px] bg-noche-2">
        {foto ? <img src={foto} alt="Foto de portada" className="size-full object-cover" /> : <Icono nombre={Camera} tamano={40} className="text-noche-texto-3" />}
      </div>
      <h3 className="m-0 font-display text-[24px] font-bold tracking-[-0.5px]">{d.name.trim() || "Nombre del animal"}</h3>
      <div className="flex flex-wrap gap-1.5">
        <Chip>{d.species === "PERRO" ? "Perro" : "Gato"}</Chip>
        <Chip>{d.sex === "HEMBRA" ? "Hembra" : "Macho"}</Chip>
        <Chip>{TAMANOS.find((t) => t.id === d.size)?.etiqueta}</Chip>
        {etapa && <Chip>{etapa}</Chip>}
        {org && <Chip tono="laguna">{ciudadTexto(org.city)}</Chip>}
      </div>
      <p className="m-0 text-[14px] leading-relaxed text-noche-texto-2">{historia}</p>
    </article>
  );
}

export default function PublicarV2() {
  const { membership, porSubir, enLinea, sincronizar, sincronizando, subidos } = useContextoEquipo();
  const { city } = useApp();
  const [orgs, setOrgs] = useState<OrganizationOption[]>([]);
  const [d, setD] = useState<BorradorTexto>(() => ({ ...BORRADOR_VACIO, ...readJSON<Partial<BorradorTexto>>(CLAVE_BORRADOR, {}) }));
  const [fotos, setFotos] = useState<FotoLocal[]>([]);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState<string | null>(null);
  /** Vista previa de la foto que la revisión con IA marcó como inapropiada (esa foto no puede quedar de portada). */
  const [fotoMarcada, setFotoMarcada] = useState<string | null>(null);
  const entradaFoto = useRef<HTMLInputElement | null>(null);

  const fijaOrg = membership.role === "ORG_EDITOR" ? membership.orgId : null;
  useEffect(() => {
    void listOrganizations().then(setOrgs);
  }, []);
  const visibles = fijaOrg ? orgs.filter((o) => o.id === fijaOrg) : orgs;
  const orgId = fijaOrg ?? d.orgId ?? "";
  const org = organizacionElegida({ orgs, membership, orgIdBorrador: d.orgId, ciudadRespaldo: city ?? "Riohacha" });

  useEffect(() => {
    writeJSON(CLAVE_BORRADOR, d);
  }, [d]);

  // Libera las vistas previas SOLO al salir de la pantalla (si fuera en cada cambio, se romperían las fotos visibles).
  const fotosRef = useRef(fotos);
  useEffect(() => {
    fotosRef.current = fotos;
  }, [fotos]);
  useEffect(() => () => fotosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const poner = <K extends keyof BorradorTexto>(k: K, v: BorradorTexto[K]) => setD((prev) => ({ ...prev, [k]: v }));

  const alElegirFotos = async (archivos: FileList | null) => {
    if (!archivos || archivos.length === 0) return;
    const lista = Array.from(archivos).slice(0, MAX_FOTOS - fotos.length);
    setErrores([]);
    setProgreso(`Comprimiendo 0 de ${lista.length}…`);
    const { ok, errors } = await compressPhotosSequentially(lista, (hechas, total) => setProgreso(`Comprimiendo ${hechas} de ${total}…`));
    setFotos((prev) => [...prev, ...ok.map((p) => ({ ...p, preview: URL.createObjectURL(p.blob) }))]);
    setErrores(errors);
    setProgreso(null);
  };

  const quitarFoto = (i: number) => {
    const objetivo = fotos[i];
    if (objetivo) {
      URL.revokeObjectURL(objetivo.preview);
      if (objetivo.preview === fotoMarcada) setFotoMarcada(null);
    }
    setFotos((prev) => prev.filter((_, idx) => idx !== i));
  };

  const historiaAuto = useMemo(() => historiaAutomatica(d, etiquetaCiudad(org)), [d, org]);
  const historia = d.customStory || historiaAuto;
  const portadaBloqueada = esPortadaBloqueada(fotos[0]?.preview, fotoMarcada);
  const puede = puedeGuardarAnimal(d, org, guardando, progreso) && !portadaBloqueada;

  const guardar = async () => {
    if (!org) return;
    setGuardando(true);
    const borrador = armarBorradorAnimal(d, org, newId());
    try {
      await savePetToOutbox(borrador, fotos);
      setGuardado(borrador.name);
      fotos.forEach((p) => URL.revokeObjectURL(p.preview));
      setFotos([]);
      setFotoMarcada(null);
      removeKey(CLAVE_BORRADOR);
      setD({ ...BORRADOR_VACIO, orgId: d.orgId });
      sincronizar(true);
    } catch (err) {
      setErrores([err instanceof Error ? err.message : "No se pudo guardar en el celular."]);
    } finally {
      setGuardando(false);
    }
  };

  const etiquetaGuardar = enLinea ? `Guardar y publicar${org ? ` en ${CITY_INFO[org.city].label}` : ""}` : "Guardar y publicar con señal";

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-display text-[32px] leading-[1.05] font-bold tracking-[-1.2px] lg:text-[44px] lg:tracking-[-1.6px]">Publicar un rescatado</h1>
          {porSubir > 0 && <Chip tono="ambar">{porSubir} por subir</Chip>}
        </div>
        <p className="m-0 max-w-[680px] text-[15px] leading-relaxed text-noche-texto-2">Funciona sin señal: lo que guardes queda en este celular y se sube solo.</p>
      </header>

      <ColaEnEspera enLinea={enLinea} sincronizando={sincronizando} alSubir={() => sincronizar(true)} subidos={subidos} />

      {guardado && (
        <p role="status" className="m-0 flex items-start gap-2 rounded-2xl bg-semaforo-verde-fondo p-4 text-[15px] text-noche-texto">
          <Icono nombre={Check} tamano={20} className="mt-0.5 text-semaforo-verde" />
          <span>
            <strong>{guardado}</strong> quedó guardado en este celular. Se sube solo cuando haya señal (mira “En espera”). ¿Siguiente rescatado?
          </span>
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <Panel id="pub-org" titulo="1 · Organización">
            {fijaOrg ? (
              <p className="m-0 text-[15px]">
                {org?.name ?? "Tu organización"} · {org ? ciudadTexto(org.city) : ""}
              </p>
            ) : visibles.length === 0 ? (
              <p className="m-0 text-[15px] text-noche-texto-2">No hay organizaciones registradas aún. La administración debe crearlas.</p>
            ) : (
              <Grupo nombre="Organización" className="grid sm:grid-cols-2">
                {visibles.map((o) => (
                  <Opcion key={o.id} activa={orgId === o.id} onClick={() => poner("orgId", o.id)} className="text-left">
                    {o.name}
                    <span className="block text-[13px] font-medium opacity-80">{ciudadTexto(o.city)}</span>
                  </Opcion>
                ))}
              </Grupo>
            )}
          </Panel>

          <Panel id="pub-fotos" titulo={`2 · Fotos (máx. ${MAX_FOTOS})`} apoyo="Se comprimen a menos de 38 KB en tu celular">
            <div className="grid grid-cols-3 gap-2.5">
              {fotos.map((p, i) => (
                <div key={p.preview} className="relative aspect-square overflow-hidden rounded-[18px] bg-noche-2">
                  <img src={p.preview} alt={`Foto ${i + 1}${i === 0 ? " (portada)" : ""}`} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => quitarFoto(i)}
                    aria-label={`Quitar foto ${i + 1}`}
                    className="absolute top-1.5 right-1.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-noche-capa text-noche-texto"
                  >
                    <Icono nombre={X} tamano={18} />
                  </button>
                  <span className="absolute inset-x-0 bottom-0 bg-noche-capa px-1.5 py-0.5 text-center text-[11px] font-bold text-noche-texto">
                    {p.compressedKB} KB · −{p.savingsPercent}%
                  </span>
                </div>
              ))}
              {fotos.length < MAX_FOTOS && (
                <button
                  type="button"
                  disabled={Boolean(progreso)}
                  onClick={() => entradaFoto.current?.click()}
                  className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] border-2 border-dashed border-noche-control bg-transparent p-2 text-center font-texto text-[13px] font-semibold text-noche-texto-2 disabled:cursor-default"
                >
                  <Icono nombre={CameraPlus} tamano={28} className="text-laguna-clara" />
                  {progreso ?? "Tomar o elegir foto"}
                </button>
              )}
            </div>
            <input ref={entradaFoto} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void alElegirFotos(e.target.files).finally(() => (e.target.value = ""))} />
            <RevisarFoto
              key={fotos[0]?.preview ?? "sin-portada"}
              foto={fotos[0] ? { blob: fotos[0].blob, nombre: `portada-${fotos[0].compressedKB}kb`, kb: fotos[0].compressedKB } : null}
              alResultado={(r) => setFotoMarcada(r?.inapropiada ? (fotos[0]?.preview ?? null) : null)}
            />
            {errores.map((er) => (
              <p key={er} role="alert" className="m-0 flex items-start gap-2 text-[15px] font-semibold text-semaforo-rojo">
                <Icono nombre={WarningCircle} tamano={18} /> {er}
              </p>
            ))}
          </Panel>

          <Panel id="pub-identidad" titulo="3 · Identidad">
            <Field etiqueta="Nombre" value={d.name} maxLength={40} onChange={(e) => poner("name", e.target.value)} placeholder="Ej: Canela" autoComplete="off" />
            <Grupo nombre="Especie">
              <Opcion activa={d.species === "PERRO"} onClick={() => poner("species", "PERRO")}>Perro</Opcion>
              <Opcion activa={d.species === "GATO"} onClick={() => poner("species", "GATO")}>Gato</Opcion>
            </Grupo>
            <Grupo nombre="Sexo">
              <Opcion activa={d.sex === "HEMBRA"} onClick={() => poner("sex", "HEMBRA")}>Hembra</Opcion>
              <Opcion activa={d.sex === "MACHO"} onClick={() => poner("sex", "MACHO")}>Macho</Opcion>
            </Grupo>
            <Grupo nombre="Tamaño">
              {TAMANOS.map((t) => (
                <Opcion key={t.id} activa={d.size === t.id} onClick={() => poner("size", t.id)}>{t.etiqueta}</Opcion>
              ))}
            </Grupo>
            <Grupo nombre="Edad">
              {ETAPAS_EDAD.map((a) => (
                <Opcion key={a.label} activa={d.ageMonths === a.months} onClick={() => poner("ageMonths", a.months)}>{a.label}</Opcion>
              ))}
            </Grupo>
            <Grupo nombre="Estado" className="flex-col">
              {ESTADOS.map((s) => (
                <Opcion key={s.id} activa={d.status === s.id} onClick={() => poner("status", s.id)} className="text-left">{s.etiqueta}</Opcion>
              ))}
            </Grupo>
            <div className="flex flex-col gap-1">
              <Interruptor activo={d.isSterilized} onCambiar={(v) => poner("isSterilized", v)}>
                {d.isSterilized ? "Esterilizado" : "Falta esterilizar"}
              </Interruptor>
              <Interruptor activo={d.isVaccinated} onCambiar={(v) => poner("isVaccinated", v)}>
                {d.isVaccinated ? "Vacunas al día" : "Vacunas pendientes"}
              </Interruptor>
            </div>
          </Panel>

          <Panel id="pub-etiquetas" titulo="4 · Toca lo que lo describe">
            <div role="group" aria-label="Etiquetas rápidas" className="flex flex-wrap gap-2">
              {QUICK_TAGS.map((t) => {
                const activa = d.tags.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => setD((prev) => alternarEtiqueta(prev, t.id))}
                    className={cn(
                      "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 font-texto text-[15px] font-semibold",
                      activa ? "bg-noche-seleccion text-noche-texto shadow-[inset_0_0_0_1.5px_var(--color-laguna-clara)]" : "bg-noche-2 text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
                    )}
                  >
                    {activa && <Icono nombre={Check} tamano={14} />}
                    {t.label}
                  </button>
                );
              })}
            </div>
          </Panel>

          <Panel id="pub-personalidad" titulo="5 · Personalidad" apoyo="Elige un arquetipo o ajusta">
            <div className="grid gap-2 sm:grid-cols-2">
              {ARCHETYPES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => poner("vector", { ...a.vector })}
                  className="cursor-pointer rounded-2xl border-0 bg-noche-2 p-3 text-left font-texto text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)]"
                >
                  <span className="block text-[15px] font-bold">{a.name}</span>
                  <span className="block text-[13px] text-noche-texto-2">{a.description}</span>
                </button>
              ))}
            </div>
            {DIMENSIONS.map((dim) => (
              <div key={dim} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap justify-between gap-x-3 text-[13px]">
                  <span className="text-[15px] font-bold">{PET_DIMENSION_COPY[dim].label}</span>
                  <span className="text-noche-texto-3">
                    1 {PET_DIMENSION_COPY[dim].low} · 5 {PET_DIMENSION_COPY[dim].high}
                  </span>
                </div>
                <div role="radiogroup" aria-label={PET_DIMENSION_COPY[dim].label} className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={d.vector[dim] === n}
                      aria-label={`${PET_DIMENSION_COPY[dim].label} ${n}`}
                      onClick={() => poner("vector", { ...d.vector, [dim]: n })}
                      className={cn(
                        "min-h-11 cursor-pointer rounded-xl border-0 font-texto text-[15px] font-extrabold",
                        d.vector[dim] === n ? "bg-laguna-clara text-tinta" : "bg-noche-2 text-noche-texto-2 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </Panel>

          <Panel id="pub-historia" titulo="6 · Historia" apoyo="Se escribe sola; edítala si quieres">
            <label htmlFor="pub-historia-texto" className="sr-only">
              Historia del animal
            </label>
            <textarea
              id="pub-historia-texto"
              value={historia}
              maxLength={600}
              onChange={(e) => poner("customStory", e.target.value)}
              className="min-h-32 w-full resize-y rounded-2xl border-0 bg-noche-2 p-4 font-texto text-[16px] leading-relaxed text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)]"
            />
          </Panel>

          <div className="flex flex-col gap-2">
            <Button tamano="grande" anchoCompleto disabled={!puede} cargando={guardando} textoCargando="Guardando…" icono={<Icono nombre={CloudArrowUp} tamano={20} />} onClick={() => void guardar()}>
              {etiquetaGuardar}
            </Button>
            {portadaBloqueada && <p className="m-0 text-center text-[13px] text-semaforo-amarillo">La foto de portada no se puede usar. Quítala o elige otra para publicar.</p>}
            {!org && <p className="m-0 text-center text-[13px] text-noche-texto-3">Elige primero la organización.</p>}
            {org && d.name.trim().length < 2 && <p className="m-0 text-center text-[13px] text-noche-texto-3">Escribe el nombre del animal.</p>}
          </div>
        </div>

        <aside aria-label="Vista previa" className="hidden lg:sticky lg:top-6 lg:block">
          <VistaPrevia d={d} org={org} historia={historia} foto={fotos[0]?.preview ?? null} />
        </aside>
      </div>
    </div>
  );
}

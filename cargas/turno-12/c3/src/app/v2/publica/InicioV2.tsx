/**
 * INICIO V2 (S5 · D2; maquetas InicioV4 ≥ 1024 px e InicioMovilV4 < 1024 px).
 * Reglas (PROMPTS D2, D-030):
 *  - Un ÚNICO botón principal: "Hacer el test" (con el test completo, "Ver mis compatibles").
 *  - Sin animales del catálogo. HistoriasDeHogar solo con historias autorizadas
 *    (src/data/historias.ts; si queda vacío, va la ilustración propia del perrito y la casa).
 *  - Fotos reales autorizadas por las familias (D-063): las 4 historias, la tarjeta "Adoptar"
 *    y la guía "La regla 3-3-3". Con `autorizada: false` cada una vuelve a su ilustración.
 *  - Se omiten: logos de fundaciones, barras de necesidades, dos de las tres guías,
 *    la pregunta 4 del FAQ y "Cómo reconocer una estafa".
 *  - "Tres formas de ayudar": Adoptar y Hogar de paso → /test; Apadrinar → /catalogo?modo=apadrinar.
 *  - Las vistas previas de "Cómo funciona" son ilustraciones marcadas "Ejemplo" (D-043).
 * CaminoACasa (puntos = secciones reales) lo pone ZonaPublica.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { useApp } from "@/app/AppContext";
import { FOTOS_HOGAR, HISTORIAS } from "@/data/historias";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import { puedeVerCatalogo } from "@/lib/guarda-test";
import { QUESTIONS } from "@/lib/psychometrics";
import { removeKey, STORAGE_KEYS } from "@/lib/safe-storage";
import { BotonEnlace } from "@/ui/v2/Button";
import Icono, { type AcentoIcono } from "@/ui/v2/Icono";
import FotoAutorizada from "@/ui/v2/FotoAutorizada";
import HistoriasDeHogar from "@/ui/v2/HistoriasDeHogar";
import { historiasAutorizadas } from "@/ui/v2/logica";
import { CasaFamilia, FichaPerrito, Huella, Perrito } from "@/ui/v2/marca/Marca";
import {
  ArrowDown,
  ArrowRight,
  CalendarHeart,
  ChatTeardropText,
  ClipboardText,
  DeviceMobile,
  HandHeart,
  Heart,
  HouseLine,
  LockSimpleOpen,
  PawPrint,
  Plus,
  SealCheck,
  Sparkle,
} from "@/ui/v2/iconos/phosphor";
import type { IconoSvg } from "@/ui/v2/iconos/tipos";
import { cn } from "@/ui/v2/cn";
import { botonPrincipal, destinoFormas } from "./navegacion-publica";
import { ANTETITULO, CONTENEDOR, TITULO_SECCION } from "./estilo";


function movimientoReducido(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Lleva a #como o #faq cuando se llega con un enlace "/#como" (React Router no desplaza solo). */
function useDesplazarAHash() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView({ behavior: movimientoReducido() ? "auto" : "smooth", block: "start" });
  }, [hash]);
}

function Mosaico({ icono, acento, fondo, tamano = 20, className }: { icono: IconoSvg; acento: AcentoIcono; fondo: string; tamano?: number; className?: string }) {
  return (
    <span className={cn("flex flex-none items-center justify-center", fondo, className)}>
      <Icono nombre={icono} duo acento={acento} tamano={tamano} />
    </span>
  );
}

/** "Este celular recuerda tu test · Borrar" (V1, SEG-08) con el estilo nuevo. */
function AvisoPerfil() {
  const { profile, setProfile } = useApp();
  const [borrado, setBorrado] = useState(false);
  const T = TEXTOS_ADOPTANTE.avisoPerfil;
  if (borrado && !profile) {
    return (
      <p role="status" className="m-0 rounded-[18px] bg-laguna-50 p-3.5 text-sm font-semibold text-laguna-900">
        {T.confirmacion}
      </p>
    );
  }
  if (!profile) return null;
  return (
    <div className="flex items-center gap-3 rounded-[18px] bg-blanco p-3 text-sm shadow-[inset_0_0_0_1px_var(--color-linea)]">
      <span className="text-texto-2">
        <Icono nombre={DeviceMobile} tamano={20} />
      </span>
      <p className="m-0 min-w-0 flex-1">
        <span className="font-semibold">{T.mensaje}</span>
        <span className="block text-[13px] text-texto-2">{T.detalle}</span>
      </p>
      <button
        type="button"
        onClick={() => {
          setProfile(null);
          removeKey(STORAGE_KEYS.wizardDraft);
          setBorrado(true);
        }}
        className="min-h-11 flex-none cursor-pointer rounded-[14px] border-0 bg-superficie px-3.5 font-texto text-sm font-semibold text-tinta hover:bg-linea"
      >
        {T.boton}
      </button>
    </div>
  );
}

/** Ilustración propia en lugar de las historias (sin autorización escrita, D-030). */
function IlustracionHogar({ alto }: { alto: string }) {
  return (
    <div aria-hidden="true" className={cn("relative overflow-hidden rounded-[30px] bg-linear-160 from-durazno-50 to-laguna-100 shadow-sombra-2 lg:rounded-[36px]", alto)}>
      <span className="absolute -right-16 -bottom-20 size-72 rounded-full bg-durazno-100 lg:size-96" />
      <span className="absolute top-8 left-6 flex gap-3 opacity-70 lg:top-12 lg:left-10">
        {[0, 1, 2, 3, 4].map((i) => (
          <Huella key={i} tamano={14} rotacion={90} style={{ marginTop: i % 2 ? 0 : 10 }} />
        ))}
      </span>
      <span className="absolute right-6 bottom-6 lg:right-12 lg:bottom-12">
        <CasaFamilia tamano={150} />
      </span>
      <span className="absolute bottom-2 left-4 lg:bottom-6 lg:left-10">
        <Perrito tamano={220} />
      </span>
    </div>
  );
}

const PASOS = [
  { titulo: "Responde 7 situaciones", texto: "Escenarios reales del día a día. No hay respuestas buenas ni malas: hay hogares distintos.", textoMovil: "Escenarios reales del día a día. No hay respuestas buenas ni malas.", icono: ClipboardText, acento: "laguna-100" as const, fondo: "bg-laguna-50" },
  { titulo: "Conoce a tus compatibles", texto: "Te mostramos quiénes encajan con tu hogar y el porqué de cada afinidad.", textoMovil: "Quiénes encajan con tu hogar y el porqué de cada afinidad.", icono: Sparkle, acento: "durazno-100" as const, fondo: "bg-durazno-50" },
  { titulo: "Postúlate con acompañamiento", texto: "La fundación te conoce, acuerdan una visita y te acompaña 90 días.", textoMovil: "La fundación te conoce y te acompaña 90 días.", icono: HouseLine, acento: "laguna-100" as const, fondo: "bg-laguna-50" },
];

/** Preguntas 1–3 de la maqueta; la 4 ("¿Cómo sé que mi aporte llega?") se omite (D-030). */
const FAQ = [
  ["¿Por qué debo hacer un test?", "Porque te presenta a quienes encajan con tu ritmo, tu casa y tu tiempo, y te explica el porqué. Así nadie elige por una foto."],
  ["¿Cuánto cuesta adoptar?", "Nada. Ninguna fundación cobra por entregar un animal. Si alguien te pide dinero a nombre de una fundación, es estafa."],
  ["¿Qué pasa con mis datos?", "Tus respuestas se usan para calcular la afinidad y para tu postulación. En “Tus datos” ves qué guardamos, para qué y cómo pedir que se borre."],
] as const;

function EtiquetaEjemplo() {
  return <span className="absolute top-4 right-4 rounded-full bg-superficie px-2.5 py-1 text-xs font-semibold text-texto-2">Ejemplo</span>;
}

/** Vistas previas (escritorio) de "Cómo funciona": ilustraciones decorativas marcadas "Ejemplo" (D-043). */
function VistaPaso({ paso }: { paso: number }) {
  const q = QUESTIONS[1];
  if (paso === 0 && q) {
    return (
      <div className="flex flex-col gap-4">
        <span className="text-sm font-semibold text-texto-3">
          Situación 2 de {QUESTIONS.length}
        </span>
        <span className="relative block h-[34px]">
          <span className="absolute top-4 right-10 left-1 border-t-2 border-dashed border-sendero" />
          {[10, 34, 58, 82].map((x, i) => (
            <span key={x} className="absolute" style={{ left: x, top: i % 2 ? 8 : 15 }}>
              <Huella tamano={11} rotacion={90} />
            </span>
          ))}
          <span className="absolute top-0 left-[100px] flex size-[34px] items-center justify-center rounded-full bg-blanco shadow-sombra-1">
            <FichaPerrito tamano={28} conFicha={false} estado="curioso" />
          </span>
          <span className="absolute -top-0.5 right-0">
            <CasaFamilia tamano={36} />
          </span>
        </span>
        <b className="font-display text-[28px] leading-[1.1] font-bold tracking-[-0.8px]">{q.title}</b>
        <span className="line-clamp-3 text-[15px] leading-normal text-texto-2">{q.scenario}</span>
        {q.options.slice(0, 3).map((o, i) => (
          <span
            key={o.id}
            className={cn(
              "flex min-h-[52px] items-center gap-3 rounded-[14px] px-4 py-2 text-[15px]",
              i === 1 ? "bg-laguna-700 text-blanco" : "bg-blanco text-tinta shadow-[inset_0_0_0_1.5px_var(--color-borde-input)]",
            )}
          >
            <span className={cn("flex size-[26px] flex-none items-center justify-center rounded-lg text-[13px] font-bold", i === 1 ? "bg-durazno-500 text-tinta" : "bg-superficie text-texto-2")}>{i + 1}</span>
            <span className="line-clamp-2">{o.text}</span>
          </span>
        ))}
      </div>
    );
  }
  if (paso === 1) {
    return (
      <div className="flex flex-col gap-3.5">
        <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-4">
          <span className="flex aspect-square w-full items-center justify-center rounded-[20px] bg-linear-160 from-durazno-50 to-laguna-100">
            <FichaPerrito tamano={72} estado="feliz" conFicha={false} />
          </span>
          <span className="flex flex-col gap-1">
            <b className="font-display text-[26px] font-bold tracking-[-0.6px]">Ejemplo</b>
            <span className="text-sm text-texto-3">Hembra · 3 años · Mediana</span>
            <span className="mt-1.5 self-start rounded-full bg-laguna-50 px-2.5 py-[5px] text-[13px] font-bold text-laguna-800">92 % de afinidad</span>
          </span>
        </div>
        <span className="mt-1.5 text-[13px] font-semibold text-texto-3">Por qué encajan</span>
        {["Tranquila en casa: encaja con tu ritmo", "Paseos de 30 a 40 minutos, como los tuyos", "Convive bien con adultos"].map((r) => (
          <span key={r} className="flex items-center gap-2.5 text-[15px] text-tinta">
            <span className="text-laguna-700">
              <Icono nombre={SealCheck} duo tamano={18} />
            </span>
            {r}
          </span>
        ))}
        <span className="mt-1 flex gap-2.5 rounded-[14px] bg-superficie px-3.5 py-3 text-sm leading-snug text-texto-2">
          <Icono nombre={ChatTeardropText} duo acento="durazno-100" tamano={18} />
          <span>
            <b className="font-semibold text-tinta">A tener en cuenta:</b> le cuesta quedarse sola más de 4 horas.
          </span>
        </span>
      </div>
    );
  }
  const hitos: Array<[string, string | null, "hecho" | "actual" | "pendiente"]> = [
    ["Postulación enviada", null, "hecho"],
    ["Revisión de la fundación", null, "actual"],
    ["Videollamada y visita", "Acordadas por WhatsApp", "pendiente"],
    ["Llegada a casa", "90 días de acompañamiento", "pendiente"],
  ];
  return (
    <div className="flex flex-col gap-[18px]">
      <span className="flex items-center justify-between pr-20">
        <b className="font-display text-[26px] font-bold tracking-[-0.6px]">Tu proceso</b>
        <span className="rounded-full bg-salvia-100 px-2.5 py-[5px] text-[13px] font-bold text-salvia-700">En curso</span>
      </span>
      <div className="relative flex flex-col gap-[18px] pl-0.5">
        <span className="absolute top-3 bottom-3 left-[9.5px] border-l-2 border-dashed border-sendero" />
        {hitos.map(([t, s, e]) => (
          <div key={t} className="relative flex items-start gap-3.5">
            <span
              className={cn(
                "mt-[3px] size-4 flex-none rounded-full",
                e === "hecho" && "bg-laguna-700 ring-4 ring-laguna-50",
                e === "actual" && "bg-blanco shadow-[inset_0_0_0_3px_var(--color-laguna-700)] ring-4 ring-laguna-50",
                e === "pendiente" && "bg-blanco shadow-[inset_0_0_0_2px_var(--color-sendero)]",
              )}
            />
            <span className="flex flex-col gap-0.5">
              <b className={cn("text-[15px] font-semibold", e === "pendiente" ? "text-texto-3" : "text-tinta")}>{t}</b>
              {s && <span className="text-sm text-texto-3">{s}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IrA({ children, claro = false }: { children: ReactNode; claro?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2 text-[15px] font-semibold", claro ? "text-blanco" : "text-laguna-700")}>
      {children}
      <Icono nombre={ArrowRight} tamano={16} />
    </span>
  );
}

export default function InicioV2() {
  const { profile } = useApp();
  const testCompleto = puedeVerCatalogo(profile);
  const principal = botonPrincipal(testCompleto);
  const formas = destinoFormas();
  const hayHistorias = historiasAutorizadas(HISTORIAS).length > 0;
  const [paso, setPaso] = useState(0);
  const [abierta, setAbierta] = useState(0);
  useDesplazarAHash();

  const flecha = <Icono nombre={ArrowRight} tamano={18} />;

  return (
    <div className="pb-6">
      {/* Hero */}
      <section aria-labelledby="inicio-titulo" className={cn(CONTENEDOR, "grid gap-7 pt-7 pb-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pt-16 lg:pb-6")}>
        <div className="flex flex-col gap-[18px] lg:gap-7">
          <span className="flex animate-subir items-center gap-2 self-start rounded-full bg-blanco py-[5px] pr-3 pl-[5px] text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--color-linea)] [animation-delay:50ms] lg:py-1.5 lg:pr-3.5 lg:pl-1.5 lg:text-sm">
            <span className="flex size-[22px] items-center justify-center rounded-full bg-durazno-50 lg:size-6">
              <Huella tamano={12} rotacion={0} tono="durazno" />
            </span>
            <span className="lg:hidden">Riohacha y Armenia</span>
            <span className="hidden lg:inline">Adopción responsable en Riohacha y Armenia</span>
          </span>
          <h1 id="inicio-titulo" className="m-0 animate-subir text-[46px] leading-[0.98] font-bold tracking-[-1.8px] [animation-delay:140ms] lg:text-[82px] lg:leading-[0.96] lg:tracking-[-3.4px]">
            Adopta con el corazón y con la{" "}
            <span className="relative whitespace-nowrap">
              cabeza.
              <svg aria-hidden="true" focusable="false" viewBox="0 0 270 22" className="absolute -bottom-3.5 -left-1 h-[22px] w-[150px] overflow-visible lg:w-[270px]" preserveAspectRatio="none">
                <path className="animate-trazo" d="M3 14 C 70 4, 150 4, 266 11" fill="none" stroke="var(--color-durazno-500)" strokeWidth="7" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="m-0 mt-1 max-w-[520px] animate-subir text-[17px] leading-[1.55] text-texto-2 [animation-delay:240ms] lg:text-[21px]">
            7 situaciones de la vida real. Después te presentamos a quienes encajan con tu hogar, y por qué.
          </p>
          <div className="flex animate-subir flex-col gap-3 [animation-delay:340ms] lg:flex-row lg:items-center">
            <BotonEnlace to={principal.a} tamano="grande" className="shadow-[0_10px_24px_-12px_var(--color-laguna-700)] lg:min-h-[62px] lg:px-[30px] lg:text-lg" iconoFinal={flecha}>
              {principal.texto}
            </BotonEnlace>
            <a href="#como" className="hidden min-h-[62px] items-center gap-2.5 rounded-[18px] px-[22px] text-[17px] font-semibold text-tinta no-underline hover:bg-superficie lg:flex">
              Cómo funciona
              <Icono nombre={ArrowDown} tamano={18} />
            </a>
          </div>
          <div className="grid animate-subir grid-cols-3 gap-2 [animation-delay:440ms] lg:mt-3 lg:gap-5 lg:border-t lg:border-linea lg:pt-7">
            {[
              { t: "Gratis, siempre", tm: "Gratis, siempre", d: "Nadie cobra por adoptar", i: Heart, a: "durazno-100" as const, f: "lg:bg-durazno-50" },
              { t: "90 días contigo", tm: "90 días contigo", d: "Acompañamiento real", i: CalendarHeart, a: "laguna-100" as const, f: "lg:bg-laguna-50" },
              { t: "Verificadas", tm: "Fundaciones verificadas", d: "Solo fundaciones revisadas", i: SealCheck, a: "salvia-100" as const, f: "lg:bg-salvia-100" },
            ].map((x) => (
              <div key={x.t} className="flex flex-col gap-1.5 rounded-2xl bg-blanco px-2.5 py-3 text-[13px] leading-tight font-semibold shadow-[inset_0_0_0_1px_var(--color-linea)] lg:flex-row lg:items-start lg:gap-3 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none">
                <Mosaico icono={x.i} acento={x.a} fondo={cn("lg:size-10 lg:rounded-xl", x.f)} className="self-start" />
                <span className="flex flex-col gap-0.5">
                  <b className="font-semibold lg:hidden">{x.tm}</b>
                  <b className="hidden text-[15px] font-semibold lg:inline">{x.t}</b>
                  <span className="hidden text-sm font-normal text-texto-3 lg:inline">{x.d}</span>
                </span>
              </div>
            ))}
          </div>
          <AvisoPerfil />
        </div>
        <div className="relative">
          {hayHistorias ? (
            <HistoriasDeHogar className="h-[460px] lg:h-[600px]" />
          ) : (
            <IlustracionHogar alto="h-[300px] sm:h-[400px] lg:h-[600px]" />
          )}
          <div aria-hidden="true" className="absolute top-24 -left-10 hidden w-[230px] animate-flotar items-center gap-3 rounded-[20px] bg-vidrio px-4 py-3.5 shadow-sombra-1 backdrop-blur-[20px] backdrop-saturate-[1.7] lg:flex">
            <span className="flex size-11 flex-none items-center justify-center rounded-full bg-blanco ring-1 ring-tinta/6">
              <FichaPerrito tamano={36} conFicha={false} />
            </span>
            <span className="flex flex-col">
              <b className="font-display text-[15px] font-bold">Primero, el test</b>
              <span className="text-[13px] text-texto-3">Después, el catálogo</span>
            </span>
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como" aria-labelledby="como-titulo" className={cn(CONTENEDOR, "scroll-mt-28 pt-14 lg:pt-[120px]")}>
        <div className="mb-4 flex max-w-[720px] flex-col gap-2 lg:mb-11 lg:gap-3.5">
          <span className={ANTETITULO}>Cómo funciona</span>
          <h2 id="como-titulo" className={TITULO_SECCION}>
            Tres pasos, sin atajos.
          </h2>
          <p className="m-0 hidden text-[19px] leading-[1.55] text-texto-2 lg:block">Primero te conocemos. Así cada animal llega a un hogar que de verdad puede cuidarlo.</p>
        </div>
        {/* Celular: lista */}
        <ol className="m-0 list-none border-b border-linea p-0 lg:hidden">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="flex items-start gap-4 border-t border-linea py-[18px]">
              <Mosaico icono={p.icono} acento={p.acento} fondo={cn("size-12 rounded-2xl", p.fondo)} tamano={24} />
              <span className="flex flex-col gap-1">
                <span className="font-display text-[13px] font-bold text-laguna-700">PASO {i + 1}</span>
                <b className="font-display text-xl leading-[1.15] font-bold tracking-[-0.4px]">{p.titulo}</b>
                <span className="text-[15px] leading-normal text-texto-2">{p.textoMovil}</span>
              </span>
            </li>
          ))}
        </ol>
        {/* Escritorio: pasos con vista previa */}
        <div className="hidden grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-stretch gap-10 lg:grid">
          <div role="group" aria-label="Pasos" className="flex flex-col gap-2">
            {PASOS.map((p, i) => (
              <button
                key={p.titulo}
                type="button"
                aria-pressed={paso === i}
                onClick={() => setPaso(i)}
                className={cn(
                  "flex cursor-pointer items-start gap-[18px] rounded-3xl border-0 px-6 py-[22px] text-left font-texto transition-[background-color,box-shadow] duration-250 ease-toque",
                  paso === i ? "bg-blanco shadow-sombra-2" : "bg-transparent hover:bg-superficie",
                )}
              >
                <span className="mt-[3px] flex-none font-display text-[15px] font-bold text-laguna-700">0{i + 1}</span>
                <span className="flex flex-col gap-1.5">
                  <b className="font-display text-[22px] leading-[1.15] font-bold tracking-[-0.5px] text-tinta">{p.titulo}</b>
                  <span className="text-base leading-[1.55] text-texto-2">{p.texto}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="relative flex min-h-[520px] items-center justify-center overflow-hidden rounded-[36px] bg-linear-160 from-laguna-50 to-laguna-100 p-10">
            <span aria-hidden="true" className="absolute -right-20 -bottom-20 size-80 rounded-full bg-durazno-50" />
            <div aria-hidden="true" className="relative w-full max-w-[420px] rounded-[28px] bg-blanco p-7 shadow-sombra-2" key={paso}>
              <EtiquetaEjemplo />
              <div className="animate-paso">
                <VistaPaso paso={paso} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tres formas de ayudar */}
      <section id="formas" aria-labelledby="formas-titulo" className={cn(CONTENEDOR, "scroll-mt-28 pt-14 lg:pt-32")}>
        <div className="mb-4 flex flex-col gap-2 lg:mb-9 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
          <div className="flex flex-col gap-2 lg:gap-3.5">
            <span className={ANTETITULO}>Participa</span>
            <h2 id="formas-titulo" className={TITULO_SECCION}>
              Tres formas de ayudar
            </h2>
          </div>
          <p className="m-0 hidden max-w-[360px] text-lg leading-[1.55] text-texto-2 lg:block">Todas empiezan por conocerte. Ninguna empieza por una foto.</p>
        </div>
        <div className="flex flex-col gap-4 lg:grid lg:h-[720px] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-rows-2 lg:gap-5">
          <Link
            to={formas.adoptar}
            className="group relative flex h-[400px] flex-col justify-end overflow-hidden rounded-[28px] bg-linear-160 from-laguna-700 to-laguna-900 text-blanco no-underline transition-transform duration-250 ease-toque hover:-translate-y-1 lg:row-span-2 lg:h-auto lg:rounded-[32px]"
          >
            {FOTOS_HOGAR.adoptar.autorizada ? (
              <span className="absolute inset-0">
                <FotoAutorizada foto={FOTOS_HOGAR.adoptar} sizes="(min-width: 1024px) 640px, 100vw" />
              </span>
            ) : (
              <span aria-hidden="true" className="absolute inset-0">
                <span className="absolute -top-16 -right-16 size-80 rounded-full bg-blanco/6" />
                <span className="absolute top-10 right-8 lg:top-16 lg:right-16">
                  <CasaFamilia tamano={130} />
                </span>
                <span className="absolute top-24 left-6 lg:top-32 lg:left-14">
                  <Perrito tamano={150} />
                </span>
              </span>
            )}
            <span aria-hidden="true" className="absolute inset-0 bg-linear-180 from-transparent from-35% to-tinta/85" />
            <span className="relative flex flex-col gap-2 p-[22px] lg:gap-3 lg:p-9">
              <Mosaico icono={HouseLine} acento="durazno-100" fondo="size-11 rounded-[14px] bg-blanco/92 text-tinta lg:size-[52px] lg:rounded-2xl" tamano={24} />
              <b className="font-display text-[30px] leading-[1.05] font-bold tracking-[-1px] lg:text-4xl lg:tracking-[-1.2px]">Adoptar</b>
              <span className="max-w-[420px] text-[15px] leading-normal text-blanco/90 lg:text-[17px] lg:leading-[1.55]">
                <span className="lg:hidden">Para siempre, con 90 días de acompañamiento.</span>
                <span className="hidden lg:inline">Para siempre, con 90 días de acompañamiento y una fundación a tu lado.</span>
              </span>
              <span className="hidden lg:block">
                <IrA claro>Empezar con el test</IrA>
              </span>
            </span>
          </Link>
          <Link
            to={formas.hogar}
            className="flex items-center gap-3.5 rounded-3xl border border-linea bg-blanco p-5 text-tinta no-underline transition-[transform,box-shadow] duration-250 ease-toque hover:-translate-y-1 hover:shadow-sombra-1 lg:items-stretch lg:gap-6 lg:rounded-[32px] lg:p-8"
          >
            <span className="flex flex-1 items-center gap-3.5 lg:flex-col lg:items-start lg:gap-3">
              <Mosaico icono={CalendarHeart} acento="laguna-100" fondo="size-12 rounded-2xl bg-laguna-50 lg:size-[52px]" tamano={24} />
              <span className="flex flex-1 flex-col gap-[3px] lg:gap-3">
                <b className="font-display text-[19px] font-bold tracking-[-0.3px] lg:mt-1.5 lg:text-[28px] lg:leading-[1.1] lg:tracking-[-0.8px]">Ser hogar de paso</b>
                <span className="text-sm leading-snug text-texto-2 lg:text-base lg:leading-[1.55]">
                  <span className="lg:hidden">De 1 a 3 meses, gastos cubiertos.</span>
                  <span className="hidden lg:inline">De 1 a 3 meses, con los gastos cubiertos por padrinos.</span>
                </span>
                <span className="mt-auto hidden lg:block">
                  <IrA>Empezar con el test</IrA>
                </span>
              </span>
            </span>
            <span aria-hidden="true" className="hidden w-[170px] flex-none items-end justify-center overflow-hidden rounded-[22px] bg-linear-160 from-durazno-50 to-laguna-100 lg:flex">
              <FichaPerrito tamano={110} estado="quieto" conFicha={false} />
            </span>
            <span className="text-tinta lg:hidden">
              <Icono nombre={ArrowRight} tamano={18} />
            </span>
          </Link>
          <Link
            to={formas.apadrinar}
            className="flex items-center gap-3.5 rounded-3xl border border-durazno-100 bg-durazno-50 p-5 text-tinta no-underline transition-[transform,box-shadow] duration-250 ease-toque hover:-translate-y-1 hover:shadow-sombra-1 lg:items-stretch lg:gap-6 lg:rounded-[32px] lg:p-8"
          >
            <span className="flex flex-1 items-center gap-3.5 lg:flex-col lg:items-start lg:gap-3">
              <Mosaico icono={HandHeart} acento="durazno-100" fondo="size-12 rounded-2xl bg-blanco lg:size-[52px]" tamano={24} />
              <span className="flex flex-1 flex-col gap-[3px] lg:gap-3">
                <b className="font-display text-[19px] font-bold tracking-[-0.3px] lg:mt-1.5 lg:text-[28px] lg:leading-[1.1] lg:tracking-[-0.8px]">Apadrinar una necesidad</b>
                <span className="text-sm leading-snug text-texto-2 lg:text-base lg:leading-[1.55]">Vacunas, cirugías o comida.</span>
                <span className="mt-auto hidden lg:block">
                  <IrA>Ver casos que buscan padrino</IrA>
                </span>
              </span>
            </span>
            <span className="text-tinta lg:hidden">
              <Icono nombre={ArrowRight} tamano={18} />
            </span>
          </Link>
        </div>
      </section>

      {/* El catálogo se abre con tu test */}
      <section id="catalogo" aria-labelledby="catalogo-titulo" className={cn(CONTENEDOR, "scroll-mt-28 pt-14 lg:pt-32")}>
        <div className="relative grid gap-3.5 overflow-hidden rounded-[32px] bg-laguna-900 px-6 py-7 text-blanco lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center lg:gap-12 lg:rounded-[44px] lg:p-[72px]">
          <span aria-hidden="true" className="absolute -top-20 -right-20 size-[260px] rounded-full bg-radial from-durazno-500/22 to-transparent to-70% lg:-top-[180px] lg:-right-[140px] lg:size-[560px]" />
          <div className="relative flex flex-col gap-3.5 lg:gap-5">
            <Mosaico icono={LockSimpleOpen} acento="durazno-100" fondo="size-12 rounded-2xl bg-durazno-500 text-tinta lg:hidden" tamano={24} />
            <span className="hidden text-[15px] font-semibold text-laguna-900-acento lg:block">Nuestra regla</span>
            <h2 id="catalogo-titulo" className="m-0 text-[32px] leading-[1.02] font-bold tracking-[-1.2px] lg:text-[56px] lg:leading-none lg:tracking-[-2.2px]">
              El catálogo se abre con tu test.
            </h2>
            <p className="m-0 max-w-[500px] text-[15px] leading-relaxed text-laguna-900-texto lg:text-[19px]">
              <span className="lg:hidden">Primero te conocemos; después te presentamos a quienes encajan contigo. Así nadie elige por una foto.</span>
              <span className="hidden lg:inline">Primero te conocemos; después te presentamos a quienes encajan contigo. Así nadie elige por una foto y cada animal llega a un hogar que puede cuidarlo.</span>
            </p>
            <BotonEnlace to={testCompleto ? "/catalogo" : "/test"} variante="durazno" className="mt-1 min-h-[54px] rounded-2xl text-base lg:mt-2 lg:min-h-[58px] lg:self-start lg:rounded-[18px] lg:px-[26px] lg:text-[17px]" iconoFinal={flecha}>
              Abrir mi catálogo
            </BotonEnlace>
          </div>
          <div aria-hidden="true" className="relative hidden h-[330px] lg:block">
            {[
              { l: 10, t: 40, r: -8, f: "bg-blanco/6" },
              { l: 220, t: 30, r: 7, f: "bg-blanco/6" },
              { l: 114, t: 64, r: 0, f: "bg-blanco/10" },
            ].map((c) => (
              <div key={c.l} className={cn("absolute flex h-[250px] w-[200px] flex-col gap-2.5 rounded-3xl p-3 ring-1 ring-blanco/14 ring-inset", c.f)} style={{ left: c.l, top: c.t, transform: `rotate(${c.r}deg)` }}>
                <span className="flex flex-1 items-center justify-center rounded-2xl bg-blanco/8 text-blanco/40">
                  <Icono nombre={PawPrint} tamano={34} />
                </span>
                <span className="h-3 w-3/5 rounded-md bg-blanco/22" />
                <span className="h-2.5 w-2/5 rounded-[5px] bg-blanco/14" />
              </div>
            ))}
            <span className="absolute top-40 left-[184px] flex size-[76px] items-center justify-center rounded-full bg-blanco text-laguna-900 shadow-sombra-2">
              <Icono nombre={LockSimpleOpen} duo acento="durazno-100" tamano={32} />
            </span>
          </div>
        </div>
      </section>

      {/* Guía: solo "La regla 3-3-3" (D-030) */}
      <section id="guia" aria-labelledby="guia-titulo" className="scroll-mt-28 pt-14 lg:pt-32">
        <div className={cn(CONTENEDOR, "mb-4 flex flex-col gap-2 lg:mb-9 lg:gap-3.5")}>
          <span className={ANTETITULO}>Guía</span>
          <h2 id="guia-titulo" className={TITULO_SECCION}>
            Antes de adoptar
          </h2>
        </div>
        <div className={cn(CONTENEDOR, "grid lg:grid-cols-3 lg:gap-5")}>
          <Link
            to="/seguimiento"
            className="flex w-[260px] flex-col overflow-hidden rounded-3xl border border-linea bg-blanco text-tinta no-underline transition-[transform,box-shadow] duration-250 ease-toque hover:-translate-y-1 hover:shadow-sombra-1 lg:w-auto lg:rounded-[28px]"
          >
            {FOTOS_HOGAR.guia333.autorizada ? (
              <span className="block aspect-[16/10] overflow-hidden">
                <FotoAutorizada foto={FOTOS_HOGAR.guia333} sizes="(min-width: 1024px) 400px, 260px" />
              </span>
            ) : (
              <span aria-hidden="true" className="relative flex aspect-[16/10] items-end justify-center overflow-hidden bg-linear-160 from-laguna-50 to-durazno-100">
                <span className="absolute top-5 left-6 flex gap-2.5">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="flex size-10 items-center justify-center rounded-xl bg-blanco font-display text-lg font-bold text-laguna-700 shadow-sombra-1">
                      3
                    </span>
                  ))}
                </span>
                <span className="absolute right-5 bottom-3">
                  <CasaFamilia tamano={70} />
                </span>
                <span className="absolute bottom-2 left-8">
                  <FichaPerrito tamano={64} conFicha={false} estado="feliz" />
                </span>
              </span>
            )}
            <span className="flex flex-col gap-1.5 px-[18px] pt-4 pb-[18px] lg:gap-2.5 lg:p-6">
              <span className="text-xs font-semibold text-laguna-700 lg:text-[13px]">Adaptación</span>
              <b className="font-display text-lg leading-[1.2] font-bold tracking-[-0.3px] lg:text-[23px] lg:tracking-[-0.5px]">La regla 3-3-3: los primeros tres meses</b>
            </span>
          </Link>
        </div>
      </section>

      {/* Preguntas (1–3) */}
      <section id="faq" aria-labelledby="faq-titulo" className={cn(CONTENEDOR, "grid scroll-mt-28 gap-2 pt-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16 lg:pt-32")}>
        <div className="flex flex-col gap-2 lg:gap-3.5">
          <span className={ANTETITULO}>Preguntas</span>
          <h2 id="faq-titulo" className={TITULO_SECCION}>
            Lo que más nos preguntan
          </h2>
        </div>
        <div className="mt-2 border-t border-linea lg:mt-0">
          {FAQ.map(([q, a], i) => (
            <div key={q} className="border-b border-linea">
              <h3 className="m-0 font-texto">
                <button
                  type="button"
                  aria-expanded={abierta === i}
                  aria-controls={`faq-${i}`}
                  onClick={() => setAbierta(abierta === i ? -1 : i)}
                  className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent p-0 text-left font-texto text-[17px] font-semibold text-tinta lg:min-h-20 lg:gap-4 lg:text-xl"
                >
                  {q}
                  <span
                    className={cn(
                      "flex size-[34px] flex-none items-center justify-center rounded-full transition-[transform,background-color] duration-250 ease-toque lg:size-[38px]",
                      abierta === i ? "rotate-45 bg-laguna-50" : "bg-superficie",
                    )}
                  >
                    <Icono nombre={Plus} tamano={16} />
                  </span>
                </button>
              </h3>
              <p id={`faq-${i}`} hidden={abierta !== i} className="m-0 mb-[18px] max-w-[620px] animate-subir text-[15px] leading-[1.6] text-texto-2 lg:mb-7 lg:text-[17px] lg:leading-[1.65]">
                {a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Final */}
      <section aria-labelledby="fin-titulo" className={cn(CONTENEDOR, "pt-14 lg:pt-32")}>
        <div className="relative flex flex-col gap-3.5 overflow-hidden rounded-[32px] bg-durazno-50 px-6 pt-7 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center lg:gap-10 lg:rounded-[44px] lg:px-[72px] lg:py-16">
          <div className="flex flex-col gap-3.5 lg:gap-5">
            <h2 id="fin-titulo" className="m-0 text-[32px] leading-[1.02] font-bold tracking-[-1.2px] lg:text-[56px] lg:leading-none lg:tracking-[-2.2px]">
              Alguien te está esperando.
            </h2>
            <p className="m-0 max-w-[520px] text-[15px] leading-[1.55] text-texto-2 lg:text-[19px]">Dos minutos para conocerte. Toda una vida para acompañarse.</p>
            <BotonEnlace to={principal.a} className="min-h-[54px] rounded-2xl text-base lg:min-h-[62px] lg:self-start lg:rounded-[18px] lg:px-[30px] lg:text-lg" iconoFinal={flecha}>
              {principal.texto}
            </BotonEnlace>
          </div>
          <div aria-hidden="true" className="relative h-[190px] lg:h-[300px]">
            <span className="absolute inset-x-[30px] -bottom-[60px] h-[180px] rounded-[50%] bg-durazno-100 lg:inset-x-0 lg:-bottom-10 lg:left-2.5 lg:h-[220px]" />
            <span className="absolute -bottom-1.5 left-1/2 -ml-[90px] lg:left-5 lg:ml-0">
              <span className="lg:hidden">
                <Perrito tamano={180} />
              </span>
              <span className="hidden lg:block">
                <Perrito tamano={260} />
              </span>
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

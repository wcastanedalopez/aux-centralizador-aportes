/**
 * TEST V2 (S6 · D3) en /test: "Antes de empezar" (D-031), las 7 situaciones y "Llegaste a casa.".
 * Maquetas TestV4 y TestMovilV4. Preguntas, opciones, orden barajado, pesos y banderas salen de
 * psychometric-test.json y del motor SIN cambios; el borrador, la semilla y el perfil salen de
 * src/lib/borrador-test.ts (el mismo módulo que usa la V1). Con una bandera BLOQUEO, la variante Pausa (D-025).
 * Atajos 1–4 y Enter: solo en las situaciones 1..7 y desde 1024 px (test-logica.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useApp } from "@/app/AppContext";
import CitySelector from "@/components/CitySelector";
import type { EstadoGuardaTest } from "@/components/RequiereTest";
import { CITY_INFO } from "@/config/brand";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import {
  construirPerfilDesdeBorrador,
  contextoTestListo,
  guardarBorradorTest,
  leerBorradorTest,
  limpiarBorradorTest,
  MAX_LARGO_NOMBRE_ADOPTANTE,
  nuevoBorradorTest,
  OPCIONES_VIVIENDA,
  opcionesBarajadasParaPregunta,
  TEXTOS_ANTES_DE_EMPEZAR,
  type WizardDraft,
} from "@/lib/borrador-test";
import { destinoTrasTest } from "@/lib/guarda-test";
import { PATH_COPY, QUESTIONS, renderScenario } from "@/lib/psychometrics";
import type { AdopterProfile } from "@/lib/types";
import Button from "@/ui/v2/Button";
import ChoiceList from "@/ui/v2/ChoiceList";
import Chip from "@/ui/v2/Chip";
import Field from "@/ui/v2/Field";
import Icono from "@/ui/v2/Icono";
import ListenButton from "@/ui/v2/ListenButton";
import ProgresoTest from "@/ui/v2/ProgresoTest";
import { ArrowCounterClockwise, ArrowRight, CheckCircle, Sparkle } from "@/ui/v2/iconos/phosphor";
import { CasaFamilia, Huella, Perrito } from "@/ui/v2/marca/Marca";
import { cn } from "@/ui/v2/cn";
import { CLASES_CIUDAD } from "../publica/clases-ciudad";
import { useCromado } from "../publica/cromado";
import Barras5DV2 from "./Barras5DV2";
import { BarraEnfocada, COLUMNA_ENFOCADA, IconoAtras, PieFijo } from "./Enfoque";
import PausaV2 from "./PausaV2";
import { accionTecladoTest, esRutaPausa, etiquetaBotonTest, ideasDelHogar, textoEscucharSituacion } from "./test-logica";

const MS_MOVIMIENTO = 600;

/** Campos donde teclear no debe disparar los atajos (los radios del test SÍ los admiten). */
function esCampoEditable(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return true;
  if (t instanceof HTMLInputElement) return !["radio", "checkbox", "button", "submit"].includes(t.type);
  return false;
}

export default function TestV2() {
  const { city, setCity, setProfile } = useApp();
  const navigate = useNavigate();
  const guarda = (useLocation().state ?? null) as Partial<EstadoGuardaTest> | null;
  const vieneDeGuarda = guarda?.motivo === "guarda-test";
  // "Editar" en la postulación repite el test y vuelve a donde estaba (sin el aviso de la guarda).
  const editando = (guarda as { motivo?: string } | null)?.motivo === "editar-test";

  const [draft, setDraft] = useState<WizardDraft>(() => leerBorradorTest(city));
  const [moviendo, setMoviendo] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeraVez = useRef(true);

  useEffect(() => {
    guardarBorradorTest(draft);
  }, [draft]);

  const total = QUESTIONS.length;
  const step = Math.min(Math.max(draft.step, 0), total + 1);
  const contextReady = contextoTestListo(draft);
  const profile = useMemo(() => (step <= total ? null : construirPerfilDesdeBorrador(draft)), [step, total, draft]);
  const enPausa = profile ? esRutaPausa(profile) : false;

  // "Nunca en el test": enfocado en todo salvo en la Pausa, que vive dentro del cromado público (D-054).
  useCromado(enPausa ? "completo" : "enfocado");

  const update = useCallback((patch: Partial<WizardDraft>) => setDraft((d) => ({ ...d, ...patch })), []);

  // Al cambiar de paso: el perrito trota y el foco va al título (lector de pantalla).
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    setMoviendo(true);
    titulo.current?.focus({ preventScroll: false });
    const t = window.setTimeout(() => setMoviendo(false), MS_MOVIMIENTO);
    return () => window.clearTimeout(t);
  }, [step]);

  const q = step >= 1 && step <= total ? QUESTIONS[step - 1]! : null;
  const seleccion = q ? (draft.answers[q.id] ?? null) : null;
  const opciones = useMemo(() => (q ? opcionesBarajadasParaPregunta(q, draft.seed) : []), [q, draft.seed]);

  const elegir = useCallback((preguntaId: string, opcionId: string) => {
    setDraft((d) => ({ ...d, answers: { ...d.answers, [preguntaId]: opcionId } }));
  }, []);

  // Atajos de teclado: 1–4 eligen la opción mostrada en esa posición y Enter continúa (solo en las situaciones, desde 1024 px).
  useEffect(() => {
    if (!q) return;
    const alPulsar = (e: KeyboardEvent) => {
      const t = e.target;
      const controlActivable = t instanceof HTMLElement && (t.tagName === "BUTTON" || t.tagName === "A");
      const accion = accionTecladoTest(e.key, {
        paso: step,
        total,
        anchoVentana: window.innerWidth,
        cantidadOpciones: opciones.length,
        haySeleccion: seleccion !== null,
        enCampoEditable: esCampoEditable(t) || (e.key === "Enter" && controlActivable),
        dialogoAbierto: document.querySelector("dialog[open]") !== null,
        conModificador: e.ctrlKey || e.metaKey || e.altKey || e.shiftKey,
      });
      if (!accion) return;
      e.preventDefault();
      if (accion.tipo === "elegir") elegir(q.id, opciones[accion.indice]!.id);
      else update({ step: step + 1 });
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [q, step, total, opciones, seleccion, elegir, update]);

  const destinoNormal = vieneDeGuarda || editando ? destinoTrasTest(guarda?.desde) : "/catalogo";
  const terminar = (p: AdopterProfile, destino: string) => {
    limpiarBorradorTest();
    setProfile(p);
    setCity(p.city);
    navigate(destino);
  };
  const repetir = () => {
    limpiarBorradorTest();
    setDraft(nuevoBorradorTest(draft.city));
  };

  const avisoGuarda = vieneDeGuarda && step <= total && (
    <div className={cn(COLUMNA_ENFOCADA, "pt-4")}>
      <div role="status" data-prueba="aviso-guarda-test" className="flex flex-col gap-1 rounded-[20px] bg-laguna-50 p-4 text-laguna-900 lg:max-w-[760px]">
        <p className="m-0 flex items-center gap-2 text-[15px] font-semibold">
          <Icono nombre={Sparkle} tamano={18} />
          {TEXTOS_ADOPTANTE.guardaTest.titulo}
        </p>
        <p className="m-0 text-[15px] leading-normal">{TEXTOS_ADOPTANTE.guardaTest.detalle}</p>
      </div>
    </div>
  );

  // ── Pausa (D-025): con el cromado público completo.
  if (profile && enPausa) {
    return <PausaV2 profile={profile} onRepetir={repetir} onVerCasos={() => terminar(profile, "/catalogo?modo=apadrinar")} />;
  }

  // ── Llegaste a casa.
  if (profile) {
    const ruta = PATH_COPY[profile.recommendedPath];
    const ideas = ideasDelHogar(profile);
    return (
      <div className="flex min-h-dvh flex-col bg-durazno-100" data-prueba="resultado-test">
        <BarraEnfocada />
        <div className={cn(COLUMNA_ENFOCADA, "grid flex-1 gap-8 pt-8 pb-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start lg:gap-14 lg:pt-14")}>
          <div className="flex flex-col gap-5">
            <Chip tono="salvia" icono={<Icono nombre={CheckCircle} tamano={16} />} className="self-start">
              Test completo · 7 de 7
            </Chip>
            <h1 ref={titulo} tabIndex={-1} className="m-0 font-display text-[44px] leading-[0.98] font-bold tracking-[-1.6px] outline-none lg:text-[72px] lg:tracking-[-3px]">
              Llegaste a casa.
            </h1>
            <p className="m-0 max-w-[560px] text-[17px] leading-normal text-durazno-100-texto lg:text-xl">
              El catálogo de {CITY_INFO[profile.city].label} ya está abierto para ti, ordenado por afinidad y con el porqué de cada porcentaje.
            </p>
            <div className="flex flex-col gap-3 rounded-[24px] bg-blanco p-5 lg:max-w-[560px]">
              <h2 className="m-0 font-display text-lg font-bold">Tu hogar, en tres ideas</h2>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {ideas.map((i) => (
                  <li key={i.dimension} className="flex items-start gap-2.5 text-[15px] leading-snug">
                    <span className="mt-0.5 flex-none text-laguna-700">
                      <Icono nombre={CheckCircle} tamano={18} />
                    </span>
                    {i.texto}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:max-w-[560px]">
              <Button tamano="grande" anchoCompleto onClick={() => terminar(profile, destinoNormal)} iconoFinal={<Icono nombre={ArrowRight} tamano={20} />}>
                Ver mis compatibles
              </Button>
              <Button variante="secundario" tamano="grande" onClick={repetir} icono={<Icono nombre={ArrowCounterClockwise} tamano={18} />}>
                Repetir el recorrido
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-5">
            <div className="relative flex items-end justify-center gap-3 rounded-[28px] bg-durazno-50 px-4 pt-6 pb-4" aria-hidden="true">
              <Huella tamano={16} rotacion={90} />
              <Huella tamano={16} rotacion={90} />
              <Perrito tamano={170} />
              <CasaFamilia tamano={120} brilla />
            </div>
            <div className="flex flex-col gap-3 rounded-[24px] bg-blanco p-5">
              <h2 className="m-0 font-display text-lg font-bold">{ruta.title}</h2>
              <p className="m-0 text-[15px] leading-normal text-texto-2">{ruta.body}</p>
              <Barras5DV2 vector={profile.vector} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Antes de empezar (no cuenta en "N/7").
  if (step === 0) {
    return (
      <div className="flex min-h-dvh flex-col">
        <BarraEnfocada />
        {avisoGuarda}
        <div className={cn(COLUMNA_ENFOCADA, "flex-1 pt-6 pb-8 lg:pt-12")}>
          <div className="flex max-w-[760px] flex-col gap-6">
            <header className="flex flex-col gap-2.5">
              <span className="text-sm font-semibold text-laguna-700 lg:text-[15px]">{TEXTOS_ANTES_DE_EMPEZAR.etapa}</span>
              <h1 ref={titulo} tabIndex={-1} className="m-0 font-display text-[34px] leading-[1.02] font-bold tracking-[-1.2px] outline-none lg:text-[52px] lg:tracking-[-2px]">
                {TEXTOS_ANTES_DE_EMPEZAR.titulo}
              </h1>
              <p className="m-0 text-[17px] leading-normal text-texto-2">
                {TEXTOS_ANTES_DE_EMPEZAR.introAntes}
                <strong>{TEXTOS_ANTES_DE_EMPEZAR.introEnfasis}</strong>
                {TEXTOS_ANTES_DE_EMPEZAR.introDespues}
              </p>
            </header>
            <Field
              etiqueta={TEXTOS_ANTES_DE_EMPEZAR.nombreEtiqueta}
              opcional
              value={draft.fullName}
              maxLength={MAX_LARGO_NOMBRE_ADOPTANTE}
              onChange={(e) => update({ fullName: e.target.value })}
              placeholder={TEXTOS_ANTES_DE_EMPEZAR.nombrePlaceholder}
              autoComplete="given-name"
            />
            <CitySelector value={draft.city} onChange={(c) => update({ city: c })} label={TEXTOS_ANTES_DE_EMPEZAR.ciudadEtiqueta} v2={CLASES_CIUDAD} />
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-3 p-0 text-[15px] font-semibold">{TEXTOS_ANTES_DE_EMPEZAR.viviendaEtiqueta}</legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {OPCIONES_VIVIENDA.map((h) => {
                  const activa = draft.housingType === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      aria-pressed={activa}
                      onClick={() => update({ housingType: h.id })}
                      className={cn(
                        "flex min-h-[76px] cursor-pointer flex-col items-start justify-center gap-0.5 rounded-[18px] border-0 px-4 text-left font-texto",
                        activa ? "bg-laguna-700 text-blanco" : "bg-blanco text-tinta shadow-[inset_0_0_0_1.5px_var(--color-borde-input)] hover:bg-superficie",
                      )}
                    >
                      <span className="font-display text-lg font-bold">{h.nombre}</span>
                      <span className="text-sm opacity-80">{h.hint}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <button
              type="button"
              onClick={() => update({ hasSafetyNets: !draft.hasSafetyNets })}
              aria-pressed={draft.hasSafetyNets}
              className={cn(
                "flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] border-0 px-4 py-3 text-left font-texto text-[15px] font-semibold",
                draft.hasSafetyNets ? "bg-laguna-700 text-blanco" : "bg-blanco text-tinta shadow-[inset_0_0_0_1.5px_var(--color-borde-input)] hover:bg-superficie",
              )}
            >
              <span>{TEXTOS_ANTES_DE_EMPEZAR.mallasPregunta}</span>
              <span className="flex-none font-display font-bold">{draft.hasSafetyNets ? TEXTOS_ANTES_DE_EMPEZAR.mallasSi : TEXTOS_ANTES_DE_EMPEZAR.mallasNo}</span>
            </button>
          </div>
        </div>
        <PieFijo
          principal={
            <Button tamano="grande" anchoCompleto disabled={!contextReady} onClick={() => update({ step: 1 })} iconoFinal={<Icono nombre={ArrowRight} tamano={20} />}>
              {TEXTOS_ANTES_DE_EMPEZAR.empezar}
            </Button>
          }
        />
      </div>
    );
  }

  // ── Situaciones 1 a 7.
  if (!q || !draft.city) return null;
  const ciudad = draft.city;
  return (
    <div className="flex min-h-dvh flex-col">
      <BarraEnfocada>
        <ProgresoTest situacion={step} total={total} moviendo={moviendo} eligio={seleccion !== null} />
      </BarraEnfocada>
      {avisoGuarda}
      <div key={q.id} className={cn(COLUMNA_ENFOCADA, "flex-1 pt-6 pb-8 lg:pt-10")}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
          <div className="flex flex-col gap-4">
            <span className="text-sm font-semibold text-laguna-700 lg:text-[15px]">
              Situación {step} de {total}
            </span>
            <h1 ref={titulo} tabIndex={-1} className="m-0 font-display text-[30px] leading-[1.05] font-bold tracking-[-1px] outline-none lg:text-[44px] lg:tracking-[-1.6px]">
              {q.title}
            </h1>
            <p className="m-0 rounded-[22px] bg-durazno-50 p-5 text-[17px] leading-relaxed">{renderScenario(q, ciudad)}</p>
            <div>
              <ListenButton texto={textoEscucharSituacion(q, ciudad, opciones)} />
            </div>
            <p className="m-0 text-sm text-texto-2">No hay respuestas buenas ni malas: responde como vives hoy, no como te gustaría vivir.</p>
          </div>
          <ChoiceList
            legenda="Elige la opción que más se parece a ti"
            opciones={opciones.map((o) => ({ valor: o.id, etiqueta: o.text }))}
            valor={seleccion}
            onCambiar={(v) => elegir(q.id, v)}
            nombre={`situacion-${q.id}`}
          />
        </div>
      </div>
      <PieFijo
        atras={
          <Button variante="secundario" tamano="grande" onClick={() => update({ step: step - 1 })} icono={<IconoAtras />}>
            Atrás
          </Button>
        }
        centro="1–4 para elegir · Enter para continuar"
        principal={
          <Button tamano="grande" anchoCompleto disabled={seleccion === null} onClick={() => update({ step: step + 1 })}>
            {etiquetaBotonTest(step, total, seleccion !== null)}
          </Button>
        }
      />
    </div>
  );
}


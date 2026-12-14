/**
 * TEST SITUACIONAL ANTI-DESEABILIDAD SOCIAL (7 dilemas)
 * Lee src/data/psychometric-test.json. La Psicóloga edita las preguntas allí,
 * no aquí.
 *
 * Minimización de datos (Ley 1581): el test NO pide teléfono. El WhatsApp
 * solo se pide cuando la persona decide postularse a un animal concreto.
 */
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CircleCheck, RotateCcw } from "lucide-react";
import { CITY_INFO, type City } from "@/config/brand";
import CitySelector from "@/components/CitySelector";
import DimensionBars from "@/components/DimensionBars";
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
import { PATH_COPY, QUESTIONS, renderScenario } from "@/lib/psychometrics";
import type { AdopterProfile } from "@/lib/types";

interface Props {
  initialCity: City | null;
  onCompleted: (profile: AdopterProfile) => void;
}

export default function AdopterPsychometricWizard({ initialCity, onCompleted }: Props) {
  const [draft, setDraft] = useState<WizardDraft>(() => leerBorradorTest(initialCity));

  useEffect(() => {
    guardarBorradorTest(draft);
  }, [draft]);

  const total = QUESTIONS.length;
  const step = Math.min(Math.max(draft.step, 0), total + 1);
  const progress = Math.round((Math.min(step, total) / total) * 100);
  const contextReady = contextoTestListo(draft);

  const profile = useMemo(() => {
    if (step <= total) return null;
    return construirPerfilDesdeBorrador(draft);
  }, [step, total, draft]);

  const update = (patch: Partial<WizardDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const choose = (questionId: string, optionId: string) => {
    setDraft((d) => ({ ...d, answers: { ...d.answers, [questionId]: optionId } }));
    window.setTimeout(() => setDraft((d) => ({ ...d, step: Math.min(total + 1, d.step + 1) })), 260);
  };

  const restart = () => {
    limpiarBorradorTest();
    setDraft(nuevoBorradorTest(draft.city));
  };

  return (
    <div className="tarjeta mx-auto max-w-2xl p-5 sm:p-7">
      <div className="mb-5">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>{step === 0 ? TEXTOS_ANTES_DE_EMPEZAR.etapa : step <= total ? `Situación ${step} de ${total}` : "Tu resultado"}</span>
          <span>{progress}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className="h-full rounded-full bg-marca-500 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {step === 0 && (
        <div className="space-y-5 animar-entrada">
          <div>
            <h1 className="text-2xl font-extrabold">{TEXTOS_ANTES_DE_EMPEZAR.titulo}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {TEXTOS_ANTES_DE_EMPEZAR.introAntes}
              <strong>{TEXTOS_ANTES_DE_EMPEZAR.introEnfasis}</strong>
              {TEXTOS_ANTES_DE_EMPEZAR.introDespues}
            </p>
          </div>
          <label className="block">
            <span className="etiqueta">{TEXTOS_ANTES_DE_EMPEZAR.nombreEtiqueta} (opcional)</span>
            <input
              className="campo"
              value={draft.fullName}
              maxLength={MAX_LARGO_NOMBRE_ADOPTANTE}
              onChange={(e) => update({ fullName: e.target.value })}
              placeholder={TEXTOS_ANTES_DE_EMPEZAR.nombrePlaceholder}
              autoComplete="given-name"
            />
          </label>
          <CitySelector value={draft.city} onChange={(c) => update({ city: c })} label={TEXTOS_ANTES_DE_EMPEZAR.ciudadEtiqueta} compact />
          <fieldset>
            <legend className="etiqueta mb-2">{TEXTOS_ANTES_DE_EMPEZAR.viviendaEtiqueta}</legend>
            <div className="grid grid-cols-3 gap-2">
              {OPCIONES_VIVIENDA.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => update({ housingType: h.id })}
                  className={`rounded-2xl border-2 px-2 py-3 text-center text-sm font-bold ${draft.housingType === h.id ? "border-marca-600 bg-marca-50" : "border-slate-200 bg-white"}`}
                >
                  {h.label}
                  <span className="mt-0.5 block text-[11px] font-medium text-slate-500">{h.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={() => update({ hasSafetyNets: !draft.hasSafetyNets })}
            aria-pressed={draft.hasSafetyNets}
            className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left text-sm font-semibold ${draft.hasSafetyNets ? "border-marca-600 bg-marca-50" : "border-slate-200 bg-white"}`}
          >
            <span>{TEXTOS_ANTES_DE_EMPEZAR.mallasPregunta}</span>
            <span className="ml-3 shrink-0 font-extrabold">{draft.hasSafetyNets ? TEXTOS_ANTES_DE_EMPEZAR.mallasSi : TEXTOS_ANTES_DE_EMPEZAR.mallasNo}</span>
          </button>
          <button type="button" disabled={!contextReady} onClick={() => update({ step: 1 })} className="boton-primario w-full">
            {TEXTOS_ANTES_DE_EMPEZAR.empezar} <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {step >= 1 && step <= total && draft.city && (() => {
        const q = QUESTIONS[step - 1]!;
        const selected = draft.answers[q.id];
        return (
          <div key={q.id} className="space-y-4 animar-entrada">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-marca-700">{q.title}</p>
              <p className="mt-2 rounded-2xl bg-arena-100 p-4 text-base leading-relaxed text-slate-800">{renderScenario(q, draft.city)}</p>
            </div>
            <div className="space-y-2.5">
              {opcionesBarajadasParaPregunta(q, draft.seed).map((o) => {
                const isSel = selected === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => choose(q.id, o.id)}
                    className={`flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left text-sm leading-relaxed transition ${
                      isSel ? "border-marca-600 bg-marca-50" : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${isSel ? "border-marca-600 bg-marca-600 text-white" : "border-slate-300"}`}>
                      {isSel && <CircleCheck className="h-3.5 w-3.5" />}
                    </span>
                    {o.text}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => update({ step: step - 1 })} className="boton-secundario">
                <ArrowLeft className="h-4 w-4" /> Anterior
              </button>
              {selected && (
                <button type="button" onClick={() => update({ step: step + 1 })} className="boton-primario">
                  Siguiente <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {profile && (
        <div className="space-y-5 animar-entrada">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold">¡Listo{profile.fullName && profile.fullName !== "Adoptante" ? `, ${profile.fullName}` : ""}!</h2>
              <p className="text-sm text-slate-600">
                Tu perfil de hogar en {CITY_INFO[profile.city].chip}
              </p>
            </div>
            <button type="button" onClick={restart} className="boton-secundario min-h-10 px-3 text-xs">
              <RotateCcw className="h-3.5 w-3.5" /> Repetir
            </button>
          </div>
          <DimensionBars vector={profile.vector} />
          <div
            className={`rounded-2xl border p-4 text-sm ${
              PATH_COPY[profile.recommendedPath].tone === "ok"
                ? "border-marca-500/40 bg-marca-50 text-marca-900"
                : PATH_COPY[profile.recommendedPath].tone === "warn"
                  ? "border-amber-400/50 bg-amber-50 text-amber-950"
                  : "border-sky-400/50 bg-sky-50 text-sky-950"
            }`}
          >
            <p className="font-extrabold">{PATH_COPY[profile.recommendedPath].title}</p>
            <p className="mt-1">{PATH_COPY[profile.recommendedPath].body}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              limpiarBorradorTest();
              onCompleted(profile);
            }}
            className="boton-primario w-full"
          >
            Ver animales compatibles conmigo <ArrowRight className="h-4 w-4" />
          </button>
          <p className="text-center text-xs text-slate-500">Tus respuestas se guardan solo en este celular hasta que decidas postularte.</p>
        </div>
      )}
    </div>
  );
}

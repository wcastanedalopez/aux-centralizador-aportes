/**
 * SEMÁFORO DE TRIAJE PARA FUNDACIONES.
 *
 * Seguridad psicométrica: el puntaje se RE-CALCULA aquí, en el celular de la
 * fundación, a partir de los IDs de respuesta guardados. Si el navegador del
 * solicitante envió un estado distinto (manipulación), se muestra la alerta.
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ChevronDown, ChevronUp, CircleCheck, CircleX, FileText, MessageCircle, ShieldAlert, TriangleAlert } from "lucide-react";
import { CITY_INFO, type City } from "@/config/brand";
import { TEXTOS_FUNDACION } from "@/data/textos-fundacion";
import CitySelector from "@/components/CitySelector";
import DimensionBars from "@/components/DimensionBars";
import { calculateEthicalMatch, type MatchResult } from "@/lib/matching-engine";
import { toWhatsAppNumber } from "@/lib/phone";
import { computePsychometrics, QUESTIONS } from "@/lib/psychometrics";
import { SEVERITY_LABEL, type AlertSeverity } from "@/lib/security-shield";
import { listApplications, listFollowups, recordFollowup, setApplicationStatus } from "@/lib/supabase-service";
import type { ApplicationRecord, ApplicationStatus, FollowupMilestone, HousingContext, TriageStatus } from "@/lib/types";
import { buildWhatsAppLink, foundationResponseLines, housingLabel } from "@/lib/whatsapp";

type Bucket = "VERDE" | "AMARILLO" | "ROJO" | "GESTIONADOS";
const MANAGED: ApplicationStatus[] = ["CONTACTADO", "APROBADO", "DESCARTADO"];
const MILESTONES: Array<{ id: FollowupMilestone; label: string }> = [
  { id: "DIA_3", label: "Día 3" },
  { id: "DIA_15", label: "Día 15" },
  { id: "DIA_30", label: "Día 30" },
  { id: "DIA_90", label: "Día 90" },
];

export interface Evaluated {
  app: ApplicationRecord;
  match: MatchResult;
  triage: TriageStatus;
  tampered: boolean;
  /** Menos respuestas que preguntas vigentes: nunca puede ser Verde (QA-01). */
  incomplete: boolean;
  answeredCount: number;
  /** Vivienda usada en el cálculo: la de la respuesta q4; el payload solo es respaldo (QA-02). */
  housing: HousingContext;
  tags: string[];
  vector: ReturnType<typeof computePsychometrics>["vector"];
}

// eslint-disable-next-line react-refresh/only-export-components -- se exporta para las pruebas del triaje (matching-engine.test.ts)
export function evaluate(app: ApplicationRecord): Evaluated {
  const psy = computePsychometrics(app.answers);
  const housing: HousingContext = psy.housingFromAnswers ? { ...app.housing, ...psy.housingFromAnswers } : app.housing;
  const match = calculateEthicalMatch(
    { vector: app.petVector, species: app.petSpecies, requiresEnclosedYard: app.petRequiresYard, specialCondition: app.petSpecialCondition },
    { vector: psy.vector, housing, flags: psy.flags, tags: psy.tags },
  );
  const incomplete = psy.answeredCount < QUESTIONS.length;
  let triage = match.status;
  // Test incompleto: tope en Amarillo (un Rojo se mantiene Rojo; nunca se suaviza).
  if (incomplete && triage === "FILTRO_VERDE") triage = "FILTRO_AMARILLO";
  if (app.shieldFlag) triage = "FILTRO_ROJO";
  const sentStatus = MANAGED.includes(app.status) ? null : app.status;
  const tampered = sentStatus !== null && !app.shieldFlag && sentStatus !== match.status;
  return { app, match, triage, tampered, incomplete, answeredCount: psy.answeredCount, housing, tags: psy.tags, vector: psy.vector };
}

function bucketOf(e: Evaluated): Bucket {
  if (MANAGED.includes(e.app.status)) return "GESTIONADOS";
  return e.triage === "FILTRO_VERDE" ? "VERDE" : e.triage === "FILTRO_AMARILLO" ? "AMARILLO" : "ROJO";
}

const BUCKETS: Array<{ id: Bucket; label: string; hint: string; cls: string }> = [
  { id: "VERDE", label: "Verde", hint: "Ideales, sin alertas", cls: "border-marca-500 bg-marca-50 text-marca-900" },
  { id: "AMARILLO", label: "Amarillo", hint: "1 punto por conversar", cls: "border-amber-400 bg-amber-50 text-amber-950" },
  { id: "ROJO", label: "Rojo", hint: "Detenidos: redirigir con empatía", cls: "border-rose-400 bg-rose-50 text-rose-900" },
  { id: "GESTIONADOS", label: "Gestionados", hint: "Contactados, aprobados, archivados", cls: "border-slate-400 bg-slate-100 text-slate-800" },
];

export default function FoundationTriageDashboard({ defaultCity }: { defaultCity: City | null }) {
  const navigate = useNavigate();
  const [apps, setApps] = useState<ApplicationRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bucket, setBucket] = useState<Bucket>("VERDE");
  const [city, setCity] = useState<City>(defaultCity ?? "Riohacha");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [followups, setFollowups] = useState<Record<string, FollowupMilestone[]>>({});

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    listApplications()
      .then((list) => {
        if (!alive) return;
        setApps(list);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Error cargando solicitudes.");
        setApps([]);
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const evaluated = useMemo(() => (apps ?? []).filter((a) => a.petCity === city).map(evaluate), [apps, city]);
  const counts = useMemo(() => {
    const c: Record<Bucket, number> = { VERDE: 0, AMARILLO: 0, ROJO: 0, GESTIONADOS: 0 };
    evaluated.forEach((e) => c[bucketOf(e)]++);
    return c;
  }, [evaluated]);
  const visible = evaluated.filter((e) => bucketOf(e) === bucket).sort((a, b) => b.match.score - a.match.score);

  const changeStatus = async (id: string, status: ApplicationStatus) => {
    await setApplicationStatus(id, status);
    setReloadKey((k) => k + 1);
  };

  const toggleExpand = async (id: string) => {
    setExpanded((cur) => (cur === id ? null : id));
    if (!followups[id]) {
      const list = await listFollowups(id).catch(() => []);
      setFollowups((f) => ({ ...f, [id]: list }));
    }
  };

  const markFollowup = async (id: string, m: FollowupMilestone) => {
    await recordFollowup(id, m, null);
    setFollowups((f) => ({ ...f, [id]: Array.from(new Set([...(f[id] ?? []), m])) }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Semáforo de solicitudes</h1>
          <p className="text-sm text-slate-600">El puntaje se recalcula en tu celular desde las respuestas: nadie puede falsificar un “verde”.</p>
        </div>
        <CitySelector value={city} onChange={setCity} label="Ciudad" compact />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {BUCKETS.map((b) => (
          <button key={b.id} type="button" onClick={() => setBucket(b.id)} className={`rounded-2xl border-2 p-3 text-left ${bucket === b.id ? b.cls : "border-slate-200 bg-white"}`}>
            <span className="flex items-center justify-between text-sm font-extrabold">
              {b.label} <span className="font-mono text-lg">{counts[b.id]}</span>
            </span>
            <span className="text-[11px] text-slate-600">{b.hint}</span>
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {apps === null && <p className="py-8 text-center text-sm text-slate-500">Cargando solicitudes…</p>}
      {apps !== null && visible.length === 0 && (
        <p className="tarjeta p-6 text-center text-sm text-slate-600">No hay solicitudes en esta bandeja para {CITY_INFO[city].chip}.</p>
      )}

      <div className="space-y-3">
        {visible.map((e) => {
          const { app, match } = e;
          const isOpen = expanded === app.id;
          const topAlert = match.knockouts[0] ?? match.alerts[0] ?? null;
          const wa = buildWhatsAppLink(toWhatsAppNumber(app.applicantWhatsapp), foundationResponseLines(app, e.triage, match.score, topAlert));
          return (
            <article key={app.id} className="tarjeta space-y-3 p-4 sm:p-5">
              {app.shieldFlag && (
                <p className="flex items-start gap-2 rounded-2xl bg-rose-600 p-3 text-sm font-semibold text-white">
                  <ShieldAlert className="h-5 w-5 shrink-0" />
                  Escudo comunitario: este contacto tiene un reporte previo ({SEVERITY_LABEL[app.shieldSeverity as AlertSeverity] ?? "reporte grave"}). No entregues sin verificación presencial.
                </p>
              )}
              {app.spamSuspect === true && (
                <p className="flex items-start gap-2 rounded-2xl bg-amber-100 p-3 text-xs font-semibold text-amber-950">
                  <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" /> {TEXTOS_FUNDACION.posibleSpam}
                </p>
              )}
              {e.tampered && (
                <p className="flex items-start gap-2 rounded-2xl bg-amber-100 p-3 text-xs font-semibold text-amber-950">
                  <TriangleAlert className="h-4 w-4 shrink-0" /> El estado enviado por el navegador del solicitante ({app.status}) no coincide con el recalculado. Se usa el recalculado.
                </p>
              )}
              {e.incomplete && (
                <p className="flex items-start gap-2 rounded-2xl bg-amber-100 p-3 text-xs font-semibold text-amber-950">
                  <TriangleAlert className="h-4 w-4 shrink-0" /> Test incompleto: respondió {e.answeredCount} de {QUESTIONS.length} situaciones. No puede quedar en Verde; pídele que complete el test.
                </p>
              )}
              <div className="flex items-start gap-3">
                {app.petPhoto && <img src={app.petPhoto} alt="" crossOrigin="anonymous" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-500">
                    {new Date(app.createdAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })} · {app.type.replaceAll("_", " ")}
                  </p>
                  <h3 className="font-extrabold">
                    {app.applicantName} → {app.petName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {CITY_INFO[app.applicantCity].chip} · {housingLabel(e.housing.housingType)} ·{" "}
                    {e.housing.isRented ? (e.housing.hasLandlordPermission ? "arriendo con permiso" : "arriendo SIN permiso") : "vivienda propia/familiar"}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-extrabold ${
                    e.triage === "FILTRO_VERDE" ? "bg-marca-600 text-white" : e.triage === "FILTRO_AMARILLO" ? "bg-amber-400" : "bg-rose-600 text-white"
                  }`}
                >
                  {match.score}%
                </span>
              </div>

              <ul className="space-y-1 text-sm">
                {match.knockouts.map((k) => (
                  <li key={k} className="flex gap-2 text-rose-800">
                    <CircleX className="mt-0.5 h-4 w-4 shrink-0" /> {k}
                  </li>
                ))}
                {match.alerts.slice(0, isOpen ? undefined : 2).map((a) => (
                  <li key={a} className="flex gap-2 text-amber-900">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {a}
                  </li>
                ))}
                {match.strengths.slice(0, isOpen ? undefined : 2).map((s) => (
                  <li key={s} className="flex gap-2 text-marca-800">
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" /> {s}
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2">
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (!MANAGED.includes(app.status) && e.triage !== "FILTRO_ROJO") void changeStatus(app.id, "CONTACTADO");
                  }}
                  className="boton-whatsapp min-h-10 px-3 text-xs"
                >
                  <MessageCircle className="h-4 w-4" />
                  {e.triage === "FILTRO_VERDE" ? "Citar a videollamada" : e.triage === "FILTRO_AMARILLO" ? "Preguntar la salvedad" : "Redirigir a apadrinar"}
                </a>
                {app.status !== "APROBADO" && e.triage !== "FILTRO_ROJO" && (
                  // QA-04: abrir el acta NO cambia el estado. Solo register_contract (acta firmada) marca APROBADO.
                  <button
                    type="button"
                    onClick={() => navigate(`/contrato?solicitud=${encodeURIComponent(app.id)}`)}
                    className="boton-primario min-h-10 px-3 text-xs"
                  >
                    <FileText className="h-4 w-4" /> Abrir acta
                  </button>
                )}
                {app.status === "APROBADO" && (
                  <button type="button" onClick={() => navigate(`/contrato?solicitud=${encodeURIComponent(app.id)}`)} className="boton-secundario min-h-10 px-3 text-xs">
                    <FileText className="h-4 w-4" /> Ver acta
                  </button>
                )}
                {app.status !== "DESCARTADO" && (
                  <button type="button" onClick={() => void changeStatus(app.id, "DESCARTADO")} className="boton-secundario min-h-10 px-3 text-xs">
                    Archivar
                  </button>
                )}
                <button type="button" onClick={() => void toggleExpand(app.id)} className="boton-secundario min-h-10 px-3 text-xs" aria-expanded={isOpen}>
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />} Detalle
                </button>
              </div>

              {isOpen && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <DimensionBars vector={e.vector} compare={app.petVector} vectorLabel="Hogar" compareLabel={app.petName} />
                  <div className="flex flex-wrap gap-1.5">
                    {e.tags.map((t) => (
                      <span key={t} className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {t}
                      </span>
                    ))}
                  </div>
                  {app.status === "APROBADO" && (
                    <div>
                      <p className="etiqueta mb-1.5">Seguimiento 3-3-3 recibido (marca cuando llegue la foto por WhatsApp):</p>
                      <div className="flex flex-wrap gap-2">
                        {MILESTONES.map((m) => {
                          const done = followups[app.id]?.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              disabled={done}
                              onClick={() => void markFollowup(app.id, m.id)}
                              className={`pildora ${done ? "border-marca-600 bg-marca-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                            >
                              {done ? "✓" : "○"} {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

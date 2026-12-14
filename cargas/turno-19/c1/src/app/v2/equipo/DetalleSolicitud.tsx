/**
 * DETALLE DE UNA SOLICITUD (FundacionV4, "Por qué este color" + acciones).
 * Conserva TODO lo de la V1 (D-029): avisos (Escudo, posible spam, estado manipulado, test incompleto), bloqueos/alertas/
 * fortalezas, WhatsApp con sus tres etiquetas (marca CONTACTADO), Abrir/Ver acta, Archivar, Detalle con barras 5D y
 * etiquetas, y el seguimiento 3-3-3 de las solicitudes aprobadas.
 *
 * A1 · QA-04: "Abrir acta" SOLO navega a /contrato?solicitud=<id>. Nunca cambia el estado: lo marca APROBADO
 * únicamente register_contract cuando el acta se firma.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TEXTOS_FUNDACION } from "@/data/textos-fundacion";
import { toWhatsAppNumber } from "@/lib/phone";
import { QUESTIONS } from "@/lib/psychometrics";
import { SEVERITY_LABEL, type AlertSeverity } from "@/lib/security-shield";
import { listFollowups, recordFollowup } from "@/lib/supabase-service";
import { accionWhatsApp, HITOS_333, marcaContactadoAlEscribir, puedeAbrirActa, puedeVerActa, type Evaluated } from "@/lib/triaje";
import type { ApplicationStatus, ApplicationType, FollowupMilestone } from "@/lib/types";
import { buildWhatsAppLink, foundationResponseLines } from "@/lib/whatsapp";
import Button from "@/ui/v2/Button";
import { ChipSemaforo } from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import { CaretDown, Check, ClipboardText, WarningCircle, WhatsappLogo, X } from "@/ui/v2/iconos/phosphor";
import { clasesBoton } from "@/ui/v2/clases-boton";
import { cn } from "@/ui/v2/cn";
import Barras5DEquipo from "./Barras5DEquipo";
import { ESTADO_SEMAFORO, iniciales, TEXTO_SEMAFORO } from "./semaforo-textos";

const QUIERE: Record<ApplicationType, string> = {
  ADOPCION: "Quiere adoptar a",
  HOGAR_DE_PASO: "Quiere ser hogar de paso de",
  APADRINAMIENTO: "Quiere apadrinar a",
};

const FILA = "flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm leading-snug";

function Marca({ tono }: { tono: "ok" | "aviso" | "bloqueo" }) {
  const clase = tono === "ok" ? "bg-semaforo-verde-fondo text-semaforo-verde" : tono === "aviso" ? "bg-semaforo-amarillo-fondo text-semaforo-amarillo" : "bg-semaforo-rojo-fondo text-semaforo-rojo";
  return (
    <span aria-hidden="true" className={cn("mt-0.5 flex size-5 flex-none items-center justify-center rounded-full", clase)}>
      <Icono nombre={tono === "ok" ? Check : tono === "aviso" ? WarningCircle : X} tamano={12} />
    </span>
  );
}

export interface DetalleProps {
  e: Evaluated;
  /** Cambia el estado (CONTACTADO al escribir por WhatsApp, DESCARTADO al archivar). */
  alCambiarEstado: (id: string, estado: ApplicationStatus) => Promise<void> | void;
}

export default function DetalleSolicitud({ e, alCambiarEstado }: DetalleProps) {
  const navigate = useNavigate();
  const { app, match } = e;
  const [abierto, setAbierto] = useState(false);
  const [hitos, setHitos] = useState<FollowupMilestone[] | null>(null);

  // El seguimiento 3-3-3 solo existe en solicitudes aprobadas (acta firmada): se carga al abrir el detalle.
  useEffect(() => {
    if (!abierto || app.status !== "APROBADO") return;
    let vivo = true;
    listFollowups(app.id)
      .catch(() => [] as FollowupMilestone[])
      .then((l) => vivo && setHitos(l));
    return () => {
      vivo = false;
    };
  }, [abierto, app.id, app.status]);

  const marcarHito = async (m: FollowupMilestone) => {
    await recordFollowup(app.id, m, null);
    setHitos((h) => Array.from(new Set([...(h ?? []), m])));
  };

  const alerta = match.knockouts[0] ?? match.alerts[0] ?? null;
  const wa = buildWhatsAppLink(toWhatsAppNumber(app.applicantWhatsapp), foundationResponseLines(app, e.triage, match.score, alerta));
  const abrirActa = puedeAbrirActa(app, e.triage);
  const verActa = puedeVerActa(app);
  const irAlActa = () => navigate(`/contrato?solicitud=${encodeURIComponent(app.id)}`);
  const estado = ESTADO_SEMAFORO[e.triage];

  return (
    <div data-detalle={app.id} className="flex flex-col gap-4 text-noche-texto">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-full bg-durazno-100 font-display text-[15px] font-bold text-tinta">
          {iniciales(app.applicantName)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="m-0 truncate font-display text-xl font-bold tracking-[-0.4px]">{app.applicantName}</h3>
          <p className="m-0 text-sm text-noche-texto-2">
            {QUIERE[app.type]} <b className="font-semibold text-noche-texto">{app.petName}</b>
          </p>
          <p className="m-0 text-xs text-noche-texto-3">{new Date(app.createdAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</p>
        </div>
        <ChipSemaforo estado={estado}>{TEXTO_SEMAFORO[estado]}</ChipSemaforo>
      </div>

      {app.shieldFlag && (
        <p className={cn(FILA, "m-0 bg-semaforo-rojo-fondo font-semibold text-semaforo-rojo")}>
          <Marca tono="bloqueo" />
          <span>
            Escudo comunitario: este contacto tiene un reporte previo ({SEVERITY_LABEL[app.shieldSeverity as AlertSeverity] ?? "reporte grave"}). No entregues sin verificación presencial.
          </span>
        </p>
      )}
      {app.spamSuspect === true && (
        <p className={cn(FILA, "m-0 bg-semaforo-amarillo-fondo font-semibold text-semaforo-amarillo")}>
          <Marca tono="aviso" />
          <span>{TEXTOS_FUNDACION.posibleSpam}</span>
        </p>
      )}
      {e.tampered && (
        <p className={cn(FILA, "m-0 bg-semaforo-amarillo-fondo font-semibold text-semaforo-amarillo")}>
          <Marca tono="aviso" />
          <span>El estado enviado por el navegador del solicitante ({app.status}) no coincide con el recalculado. Se usa el recalculado.</span>
        </p>
      )}
      {e.incomplete && (
        <p className={cn(FILA, "m-0 bg-semaforo-amarillo-fondo font-semibold text-semaforo-amarillo")}>
          <Marca tono="aviso" />
          <span>
            Test incompleto: respondió {e.answeredCount} de {QUESTIONS.length} situaciones. No puede quedar en Verde; pídele que complete el test.
          </span>
        </p>
      )}

      <section aria-labelledby={`por-que-${app.id}`} className="flex flex-col gap-2">
        <h4 id={`por-que-${app.id}`} className="m-0 text-[15px] font-bold">
          Por qué este color
        </h4>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {match.knockouts.map((k) => (
            <li key={k} className={cn(FILA, "bg-noche-2")}>
              <Marca tono="bloqueo" />
              {k}
            </li>
          ))}
          {match.alerts.map((a) => (
            <li key={a} className={cn(FILA, "bg-noche-2")}>
              <Marca tono="aviso" />
              {a}
            </li>
          ))}
          {match.strengths.map((s) => (
            <li key={s} className={cn(FILA, "bg-noche-2")}>
              <Marca tono="ok" />
              {s}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-2.5">
        {abrirActa && (
          <Button tamano="grande" anchoCompleto icono={<Icono nombre={ClipboardText} tamano={20} />} onClick={irAlActa}>
            Abrir acta
          </Button>
        )}
        {verActa && (
          <Button variante="secundario" anchoCompleto icono={<Icono nombre={ClipboardText} tamano={20} />} onClick={irAlActa}>
            Ver acta
          </Button>
        )}
        <div className="flex flex-wrap gap-2.5">
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (marcaContactadoAlEscribir(app, e.triage)) void alCambiarEstado(app.id, "CONTACTADO");
            }}
            className={cn(clasesBoton(abrirActa || verActa ? "secundario" : "principal", abrirActa || verActa ? "compacto" : "normal"), !(abrirActa || verActa) && "w-full")}
          >
            <Icono nombre={WhatsappLogo} tamano={18} />
            {accionWhatsApp(e.triage)}
          </a>
          {app.status !== "DESCARTADO" && (
            <Button variante="secundario" tamano="compacto" onClick={() => void alCambiarEstado(app.id, "DESCARTADO")}>
              Archivar
            </Button>
          )}
          <Button variante="fantasma" tamano="compacto" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)} iconoFinal={<Icono nombre={CaretDown} tamano={14} className={abierto ? "rotate-180" : undefined} />}>
            Detalle
          </Button>
        </div>
        {abrirActa && <p className="m-0 text-[13px] text-noche-texto-3">Abrir el acta no cambia el estado de la solicitud.</p>}
      </div>

      {abierto && (
        <div className="flex flex-col gap-3.5 border-t border-noche-linea pt-4">
          <Barras5DEquipo hogar={e.vector} animal={app.petVector} nombreAnimal={app.petName} />
          {e.tags.length > 0 && (
            <ul aria-label="Etiquetas del test" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {e.tags.map((t) => (
                <li key={t} className="rounded-lg bg-noche-2 px-2 py-1 font-codigo text-[11px] font-semibold text-noche-texto-2">
                  {t}
                </li>
              ))}
            </ul>
          )}
          {app.status === "APROBADO" && (
            <div>
              <p className="m-0 mb-2 text-[13px] font-semibold text-noche-texto-2">Seguimiento 3-3-3 recibido (marca cuando llegue la foto por WhatsApp):</p>
              <div className="flex flex-wrap gap-2">
                {HITOS_333.map((m) => {
                  const hecho = hitos?.includes(m.id) ?? false;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={hecho || hitos === null}
                      onClick={() => void marcarHito(m.id)}
                      className={cn(
                        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-[14px] border-0 px-4 font-texto text-[15px] font-semibold disabled:cursor-default",
                        hecho ? "bg-semaforo-verde-fondo text-semaforo-verde" : "bg-noche-2 text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)] disabled:text-noche-texto-2",
                      )}
                    >
                      {hecho && <Icono nombre={Check} tamano={14} />}
                      {m.label}
                      <span className="sr-only">{hecho ? ", recibido" : ", pendiente"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

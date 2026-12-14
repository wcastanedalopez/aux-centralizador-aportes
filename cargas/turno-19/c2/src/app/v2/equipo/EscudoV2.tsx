/**
 * ESCUDO COMUNITARIO V2 (EscudoV4) en /escudo — solo organizaciones verificadas (la guarda está en ZonaEquipo).
 * D-026: 3 severidades reales (SEVERITY_LABEL), sin texto libre ("Qué pasó"), sin "Registrado por" ni "Bitácora";
 * los textos salen de textosEscudo(escudoCompartidoUI()): PROPIO → HANDOFF, COMPARTIDO → V1. La retención sale de
 * RETENCION_SERVIDOR. El identificador viaja crudo por conexión segura al servidor, que lo seudonimiza con HMAC:
 * NUNCA se hashea en el navegador ni se usa el esquema privado del servidor. Una consulta a la vez; nunca listas, nombres ni huellas.
 *
 * PENDIENTE VALIDACIÓN LEGAL: la frase "La cédula o el celular se seudonimizan en el servidor…" y los textos de alcance
 * PROPIO vienen de la maqueta. "La persona no ve el motivo…" NO se muestra (choca con la política de privacidad).
 */
import { useId, useState } from "react";
import { entornoActual } from "@/lib/entorno";
import type { IdentifierType } from "@/lib/phone";
import { escudoCompartidoUI, reportSecurityAlert, SEVERITY_LABEL, verifyAdopterHashSecure, type AlertSeverity, type ShieldVerification } from "@/lib/security-shield";
import { useApp } from "@/app/AppContext";
import Button from "@/ui/v2/Button";
import Field from "@/ui/v2/Field";
import Icono from "@/ui/v2/Icono";
import { Check, Info, ShieldCheck, Warning, WarningCircle } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { ciudadTexto, EJEMPLO_ESCUDO, ejemploEscudoVisible, mesLargo, textosEscudo } from "./equipo-logica";

function Tipo({ valor, alCambiar, nombre }: { valor: IdentifierType; alCambiar: (t: IdentifierType) => void; nombre: string }) {
  return (
    <div role="radiogroup" aria-label={nombre} className="grid grid-cols-2 gap-2">
      {(["TEL", "CC"] as IdentifierType[]).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={valor === t}
          onClick={() => alCambiar(t)}
          className={cn(
            "min-h-12 cursor-pointer rounded-[14px] border-0 px-4 font-texto text-[15px] font-semibold",
            valor === t ? "bg-noche-texto text-noche" : "bg-noche-2 text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
          )}
        >
          {t === "TEL" ? "Celular" : "Cédula"}
        </button>
      ))}
    </div>
  );
}

/** Resultado: el rojo existe SOLO aquí por la gravedad del reporte (HANDOFF §9); nunca se le muestra a un adoptante. */
function Resultado({ r, esEjemplo = false }: { r: ShieldVerification; esEjemplo?: boolean }) {
  return (
    <div
      role="status"
      className={cn("flex flex-col gap-1.5 rounded-2xl p-4 text-[15px]", r.flagged ? "bg-semaforo-rojo-fondo text-noche-texto shadow-[inset_0_0_0_1.5px_var(--color-semaforo-rojo)]" : "bg-semaforo-verde-fondo text-noche-texto")}
    >
      {r.flagged ? (
        <>
          <p className="m-0 flex items-center gap-2 font-bold text-semaforo-rojo">
            <Icono nombre={Warning} tamano={20} /> Hay un reporte previo{esEjemplo ? " · ejemplo" : ""}
          </p>
          <p className="m-0">
            {r.severity ? SEVERITY_LABEL[r.severity] : "Reporte grave"}
            {r.cityOrigin ? ` · ${ciudadTexto(r.cityOrigin)}` : ""}
            {r.reportedMonth ? ` · ${mesLargo(r.reportedMonth)}` : ""}
          </p>
          <p className="m-0 text-[13px] text-noche-texto-2">
            {r.alcance === "PROPIO"
              ? "Es un reporte de tu organización. No es una condena: revisa la evidencia que conservan antes de decidir."
              : "No es una condena: verifica en persona y conversa con la organización que reportó antes de decidir."}
          </p>
        </>
      ) : (
        <p className="m-0 flex items-center gap-2 font-bold text-semaforo-verde">
          <Icono nombre={ShieldCheck} tamano={20} /> {r.alcance === "PROPIO" ? "Tu organización no tiene reportes de este contacto." : "Sin reportes en la red."}
        </p>
      )}
    </div>
  );
}

function Panel({ id, titulo, children }: { id: string; titulo: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-[28px] bg-noche-1 p-5 shadow-[inset_0_0_0_1px_var(--color-noche-linea)] lg:p-6">
      <h2 id={id} className="m-0 font-display text-[22px] font-bold tracking-[-0.5px]">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

export default function EscudoV2() {
  const { demo } = useApp();
  const compartido = escudoCompartidoUI();
  const t = textosEscudo(compartido);
  const idSev = useId();

  const [tipo, setTipo] = useState<IdentifierType>("TEL");
  const [valor, setValor] = useState("");
  const [resultado, setResultado] = useState<ShieldVerification | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [verEjemplo, setVerEjemplo] = useState(false);

  const [tipoR, setTipoR] = useState<IdentifierType>("TEL");
  const [valorR, setValorR] = useState("");
  const [severidad, setSeveridad] = useState<AlertSeverity>("ALTA_MALTRATO_ABANDONO");
  const [evidencia, setEvidencia] = useState(false);
  const [mensajeR, setMensajeR] = useState<{ texto: string; ok: boolean } | null>(null);

  const consultar = async () => {
    setOcupado(true);
    setError(null);
    setResultado(null);
    setVerEjemplo(false);
    try {
      setResultado(await verifyAdopterHashSecure(valor, tipo));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error consultando el Escudo.");
    } finally {
      setOcupado(false);
    }
  };

  const registrar = async () => {
    setMensajeR(null);
    try {
      const r = await reportSecurityAlert({ raw: valorR, type: tipoR, severity: severidad, applicationId: null });
      setMensajeR({ texto: r.message, ok: true });
      setValorR("");
      setEvidencia(false);
    } catch (e) {
      setMensajeR({ texto: e instanceof Error ? e.message : "No se pudo registrar el reporte.", ok: false });
    }
  };

  const ejemplo: ShieldVerification = {
    flagged: true,
    severity: EJEMPLO_ESCUDO.severidad,
    cityOrigin: EJEMPLO_ESCUDO.ciudad,
    reportedMonth: EJEMPLO_ESCUDO.mes,
    mode: "DEMO",
    alcance: compartido ? "COMPARTIDO" : "PROPIO",
  };

  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="m-0 font-display text-[32px] leading-[1.05] font-bold tracking-[-1.2px] lg:text-[44px] lg:tracking-[-1.6px]">Escudo comunitario</h1>
        <p className="m-0 max-w-[720px] text-[15px] leading-relaxed text-noche-texto-2">{t.intro}</p>
        {t.alcance && (
          <p className="m-0 flex items-center gap-2 text-[15px] font-semibold text-noche-texto">
            <Icono nombre={ShieldCheck} tamano={18} className="text-laguna-clara" /> {t.alcance}
          </p>
        )}
        {t.detalleAlcance && <p className="m-0 text-[13px] text-noche-texto-3">{t.detalleAlcance}</p>}
        {t.enRevisionLegal && (
          <p role="status" className="m-0 flex items-start gap-2 rounded-2xl bg-semaforo-amarillo-fondo p-3 text-[13px] font-semibold text-semaforo-amarillo">
            <Icono nombre={Info} tamano={18} /> <span>{t.enRevisionLegal}</span>
          </p>
        )}
        {demo && (
          <p className="m-0 rounded-2xl bg-noche-2 p-3 text-[13px] text-noche-texto-2">
            {compartido
              ? "Modo demo: prueba con el celular 300 000 0001 (reporte de otra organización) o la cédula 1000000001 (de la tuya)."
              : "Modo demo: prueba con la cédula 1000000001 (reporte de tu organización). El celular 300 000 0001 tiene un reporte de otra organización y no aparece, porque el Escudo no es compartido."}
          </p>
        )}
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel id="escudo-consultar" titulo="Consultar un contacto">
          <Tipo valor={tipo} alCambiar={setTipo} nombre="Tipo de dato a consultar" />
          <Field
            etiqueta={tipo === "TEL" ? "Celular a consultar" : "Cédula a consultar"}
            inputMode="numeric"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder={tipo === "TEL" ? "300 123 4567" : "Número de cédula"}
            autoComplete="off"
            ayuda={t.proteccion}
          />
          <Button tamano="grande" anchoCompleto disabled={valor.trim().length < 5} cargando={ocupado} textoCargando="Consultando…" onClick={() => void consultar()}>
            Verificar
          </Button>
          <p className="m-0 text-[13px] text-noche-texto-3">{t.limite}</p>
          {error && (
            <p role="alert" className="m-0 flex items-start gap-2 text-[15px] font-semibold text-semaforo-rojo">
              <Icono nombre={WarningCircle} tamano={18} /> {error}
            </p>
          )}
          {resultado && <Resultado r={resultado} />}
          {ejemploEscudoVisible(entornoActual()) && (
            <div className="flex flex-col gap-2 border-t border-noche-linea pt-3">
              <Button variante="fantasma" tamano="compacto" aria-expanded={verEjemplo} onClick={() => setVerEjemplo((v) => !v)}>
                {verEjemplo ? "Ocultar el ejemplo" : "Ver ejemplo con reporte"}
              </Button>
              {verEjemplo && <Resultado r={ejemplo} esEjemplo />}
            </div>
          )}
        </Panel>

        <Panel id="escudo-registrar" titulo="Registrar un caso comprobado">
          <p className="m-0 text-[13px] leading-relaxed text-noche-texto-2">
            {t.sinTextoLibre}
            {compartido ? "" : " El reporte solo lo verá tu organización."}
          </p>
          <Tipo valor={tipoR} alCambiar={setTipoR} nombre="Tipo de dato a registrar" />
          <Field etiqueta="Número a registrar" inputMode="numeric" value={valorR} onChange={(e) => setValorR(e.target.value)} placeholder={tipoR === "TEL" ? "300 123 4567" : "Número de cédula"} autoComplete="off" />
          <div role="radiogroup" aria-labelledby={idSev} className="flex flex-col gap-2">
            <span id={idSev} className="text-[15px] font-semibold">
              Gravedad
            </span>
            {(Object.keys(SEVERITY_LABEL) as AlertSeverity[]).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={severidad === s}
                onClick={() => setSeveridad(s)}
                className={cn(
                  "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl border-0 px-4 py-2 text-left font-texto text-[15px] text-noche-texto",
                  severidad === s ? "bg-noche-seleccion shadow-[inset_0_0_0_1.5px_var(--color-laguna-clara)]" : "bg-noche-2 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
                )}
              >
                <span aria-hidden="true" className={cn("flex size-5 flex-none items-center justify-center rounded-full", severidad === s ? "bg-laguna-clara text-tinta" : "shadow-[inset_0_0_0_2px_var(--color-noche-control)]")}>
                  {severidad === s && <Icono nombre={Check} tamano={12} />}
                </span>
                {SEVERITY_LABEL[s]}
              </button>
            ))}
          </div>
          <button
            type="button"
            role="checkbox"
            aria-checked={evidencia}
            onClick={() => setEvidencia((v) => !v)}
            className={cn(
              "flex min-h-14 w-full cursor-pointer items-start gap-3 rounded-2xl border-0 px-4 py-3 text-left font-texto text-[15px] leading-snug text-noche-texto",
              evidencia ? "bg-noche-seleccion shadow-[inset_0_0_0_1.5px_var(--color-laguna-clara)]" : "bg-noche-2 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
            )}
          >
            <span aria-hidden="true" className={cn("mt-0.5 flex size-6 flex-none items-center justify-center rounded-md text-tinta", evidencia ? "bg-durazno-500" : "shadow-[inset_0_0_0_2px_var(--color-noche-control)]")}>
              {evidencia && <Icono nombre={Check} tamano={16} />}
            </span>
            Mi organización conserva evidencia del hecho (acta, fotos, mensajes) y responde por este reporte.
          </button>
          <Button variante="secundario" tamano="grande" anchoCompleto disabled={!evidencia || valorR.trim().length < 5} onClick={() => void registrar()}>
            Registrar huella
          </Button>
          <p className="m-0 text-[13px] text-noche-texto-3">{t.retencion}</p>
          {mensajeR && (
            <p role={mensajeR.ok ? "status" : "alert"} className={cn("m-0 text-[15px]", mensajeR.ok ? "text-semaforo-verde" : "font-semibold text-semaforo-rojo")}>
              {mensajeR.texto}
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}

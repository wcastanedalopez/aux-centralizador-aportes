/**
 * CONSOLA DEL ESCUDO COMUNITARIO (solo organizaciones verificadas).
 * Una consulta a la vez, con límite por hora en el servidor. Nunca muestra
 * listas, nombres ni hashes.
 */
import { useState } from "react";
import { Fingerprint, Search, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { CITY_INFO } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import RequireMembership from "@/components/RequireMembership";
import type { IdentifierType } from "@/lib/phone";
import {
  escudoCompartidoUI,
  reportSecurityAlert,
  SEVERITY_LABEL,
  verifyAdopterHashSecure,
  type AlertSeverity,
  type ShieldVerification,
} from "@/lib/security-shield";

function TypeSwitch({ v, on }: { v: IdentifierType; on: (t: IdentifierType) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(["TEL", "CC"] as IdentifierType[]).map((t) => (
        <button key={t} type="button" onClick={() => on(t)} className={`rounded-xl border-2 py-2 text-sm font-bold ${v === t ? "border-marca-600 bg-marca-50" : "border-slate-200 bg-white"}`}>
          {t === "TEL" ? "Celular" : "Cédula"}
        </button>
      ))}
    </div>
  );
}

function EscudoInner() {
  const { demo } = useApp();
  // A4 · CUM-02: por defecto cada fundación solo ve sus propios reportes. Compartido = solo demo.
  const compartido = escudoCompartidoUI();
  const [type, setType] = useState<IdentifierType>("TEL");
  const [value, setValue] = useState("");
  const [result, setResult] = useState<ShieldVerification | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [rType, setRType] = useState<IdentifierType>("TEL");
  const [rValue, setRValue] = useState("");
  const [severity, setSeverity] = useState<AlertSeverity>("ALTA_MALTRATO_ABANDONO");
  const [evidence, setEvidence] = useState(false);
  const [rMsg, setRMsg] = useState<string | null>(null);

  const check = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await verifyAdopterHashSecure(value, type));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error consultando el Escudo.");
    } finally {
      setBusy(false);
    }
  };

  const report = async () => {
    setRMsg(null);
    try {
      const r = await reportSecurityAlert({ raw: rValue, type: rType, severity, applicationId: null });
      setRMsg(r.message);
      setRValue("");
      setEvidence(false);
    } catch (e) {
      setRMsg(e instanceof Error ? e.message : "No se pudo registrar el reporte.");
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <Fingerprint className="h-6 w-6 text-marca-600" /> Escudo comunitario
        </h1>
        <p className="text-sm text-slate-600">
          {compartido
            ? "Verifica si un contacto tiene un reporte grave de alguna organización aliada."
            : "Verifica si tu organización ya registró un reporte grave sobre este contacto. No se cruzan reportes con otras organizaciones."}{" "}
          El número viaja por conexión segura al servidor, se compara por HMAC con un secreto que nadie ve, y no queda ninguna lista consultable (Ley
          1581).
        </p>
        {compartido && (
          <p role="status" className="mt-2 flex items-start gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Función en revisión legal: en esta demo con datos ficticios el Escudo cruza reportes entre organizaciones.</span>
          </p>
        )}
        {demo && (
          <p className="mt-2 rounded-xl bg-indigo-50 p-2 text-xs text-indigo-900">
            {compartido
              ? "Modo demo: prueba con el celular 300 000 0001 (reporte de otra organización) o la cédula 1000000001 (de la tuya)."
              : "Modo demo: prueba con la cédula 1000000001 (reporte de tu organización). El celular 300 000 0001 tiene un reporte de otra organización y no aparece, porque el Escudo no es compartido."}
          </p>
        )}
      </div>

      <section className="tarjeta space-y-3 p-5">
        <TypeSwitch v={type} on={setType} />
        <input className="campo" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === "TEL" ? "300 123 4567" : "Número de cédula"} />
        <button type="button" disabled={busy || value.trim().length < 5} onClick={() => void check()} className="boton-primario w-full">
          <Search className="h-4 w-4" /> Verificar
        </button>
        {error && <p className="text-sm text-rose-700">{error}</p>}
        {result && (
          <div className={`rounded-2xl p-4 text-sm ${result.flagged ? "bg-rose-600 text-white" : "bg-marca-50 text-marca-950"}`}>
            {result.flagged ? (
              <>
                <p className="flex items-center gap-2 font-extrabold">
                  <ShieldAlert className="h-5 w-5" /> Hay un reporte previo
                </p>
                <p className="mt-1">
                  {result.severity ? SEVERITY_LABEL[result.severity] : "Reporte grave"}
                  {result.cityOrigin ? ` · ${CITY_INFO[result.cityOrigin].chip}` : ""}
                  {result.reportedMonth ? ` · ${result.reportedMonth}` : ""}
                </p>
                <p className="mt-2 text-xs opacity-90">
                  {result.alcance === "PROPIO"
                    ? "Es un reporte de tu organización. No es una condena: revisa la evidencia que conservan antes de decidir."
                    : "No es una condena: verifica en persona y conversa con la organización que reportó antes de decidir."}
                </p>
              </>
            ) : (
              <p className="flex items-center gap-2 font-bold">
                <ShieldCheck className="h-5 w-5" /> {result.alcance === "PROPIO" ? "Tu organización no tiene reportes de este contacto." : "Sin reportes en la red."}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="tarjeta space-y-3 p-5">
        <h2 className="font-extrabold">Registrar un caso comprobado</h2>
        <p className="text-xs text-slate-600">
          Solo hechos verificados y documentados por tu organización. No se guardan nombres ni descripciones libres.
          {compartido ? "" : " El reporte solo lo verá tu organización."}
        </p>
        <TypeSwitch v={rType} on={setRType} />
        <input className="campo" inputMode="numeric" value={rValue} onChange={(e) => setRValue(e.target.value)} placeholder="Número a registrar" />
        <select className="campo" value={severity} onChange={(e) => setSeverity(e.target.value as AlertSeverity)}>
          {(Object.keys(SEVERITY_LABEL) as AlertSeverity[]).map((s) => (
            <option key={s} value={s}>
              {SEVERITY_LABEL[s]}
            </option>
          ))}
        </select>
        <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-3 text-sm">
          <input type="checkbox" checked={evidence} onChange={(e) => setEvidence(e.target.checked)} className="mt-0.5 h-5 w-5 accent-marca-600" />
          <span>Mi organización conserva evidencia del hecho (acta, fotos, mensajes) y responde por este reporte.</span>
        </label>
        <button type="button" disabled={!evidence || rValue.trim().length < 5} onClick={() => void report()} className="boton-secundario w-full">
          Registrar huella
        </button>
        {rMsg && <p className="text-sm text-slate-700">{rMsg}</p>}
      </section>
    </div>
  );
}

export default function Escudo() {
  return <RequireMembership requireVerified>{() => <EscudoInner />}</RequireMembership>;
}

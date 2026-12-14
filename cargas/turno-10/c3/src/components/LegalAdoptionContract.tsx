/**
 * ACTA DE ADOPCIÓN CON FIRMA TÁCTIL Y SELLO SHA-256.
 *
 * Correcciones de auditoría frente a la versión anterior:
 * - Las casillas legales venían PRE-MARCADAS: un consentimiento pre-marcado
 *   no es "expreso" (Ley 1581). Ahora inician vacías.
 * - Traía una cédula ficticia por defecto: ahora el campo inicia vacío.
 * - El hash se calculaba al levantar el dedo y luego se podían editar nombre
 *   y cédula: el sello no cubría el documento final. Ahora se sella AL FINAL
 *   y el acta queda bloqueada (para cambiar algo hay que anular y re-firmar).
 * - El PDF se genera con la impresión nativa del navegador (0 KB de librerías).
 * - A2 · QA-05: el acta sellada se guarda en la bóveda IndexedDB de ESTE celular
 *   (nunca en localStorage: lleva cédula y dirección), vence a los 90 días y se
 *   reabre igual (mismo radicado y misma huella) al recargar. Mientras no se
 *   guarde el PDF, salir de la página pide confirmación.
 */
import { useEffect, useMemo, useState } from "react";
import { Lock, MessageCircle, Printer, Scale, ShieldCheck, TriangleAlert } from "lucide-react";
import { BRAND, CITY_INFO } from "@/config/brand";
import SignaturePad from "@/components/SignaturePad";
import { ageLabel } from "@/lib/pet-labels";
import { buildClauses, LEGAL_FRAMEWORK, newContractNumber, type ContractFields } from "@/data/legal-contrato";
import { normalizeCedula, normalizeColombianMobile, toWhatsAppNumber } from "@/lib/phone";
import { canonicalActa, loadActa, newActaRecord, saveActa, type SealedActa } from "@/lib/retencion-dispositivo";
import { registerContract } from "@/lib/supabase-service";
import type { ApplicationRecord, Pet } from "@/lib/types";
import { buildWhatsAppLink } from "@/lib/whatsapp";

async function sha256Hex(text: string): Promise<string> {
  if (!window.crypto?.subtle) throw new Error("Este navegador no permite calcular el sello (requiere https).");
  const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

interface Props {
  application: ApplicationRecord;
  pet: Pet | null;
  orgName: string;
}

export default function LegalAdoptionContract({ application, pet, orgName }: Props) {
  const [newNumber] = useState(() => newContractNumber(application.petCity));
  // La fecha se fija al abrir el acta: el documento sellado no cambia si pasa la medianoche.
  const [dateLabel] = useState(() => new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" }));
  const [adopterName, setAdopterName] = useState(application.applicantName);
  const [doc, setDoc] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(application.applicantWhatsapp);
  const [representative, setRepresentative] = useState("");
  const [sterilizationDays, setSterilizationDays] = useState(60);
  const [trialDays, setTrialDays] = useState(0);
  const [liveSignature, setLiveSignature] = useState<string | null>(null);
  const [accept1774, setAccept1774] = useState(false);
  const [accept1581, setAccept1581] = useState(false);
  const [accept527, setAccept527] = useState(false);
  const [liveSeal, setLiveSeal] = useState<{ hash: string; at: string } | null>(null);
  const [serverMsg, setServerMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Acta reabierta desde la bóveda del celular (QA-05).
  const [restored, setRestored] = useState<SealedActa | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [loadingVault, setLoadingVault] = useState(true);
  const [printed, setPrinted] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadActa(application.id)
      .then(async (a) => {
        if (!alive || !a) return;
        setRestored(a);
        setAdopterName(a.fields.adopterName);
        setDoc(a.fields.adopterDocument);
        setAddress(a.fields.adopterAddress);
        setPhone(a.fields.adopterPhone);
        setRepresentative(a.fields.orgRepresentative);
        setSterilizationDays(a.fields.sterilizationDeadlineDays);
        setTrialDays(a.fields.trialPeriodDays);
        setAccept1774(true);
        setAccept1581(true);
        setAccept527(true);
        const hash = await sha256Hex(canonicalActa(a)).catch(() => null);
        if (alive) setVerified(hash === a.seal.hash);
      })
      .finally(() => {
        if (alive) setLoadingVault(false);
      });
    return () => {
      alive = false;
    };
  }, [application.id]);

  const docNorm = normalizeCedula(doc);
  const phoneNorm = normalizeColombianMobile(phone);

  const liveFields: ContractFields = useMemo(
    () => ({
      contractNumber: newNumber,
      city: application.petCity,
      orgName,
      orgRepresentative: representative.trim() || "Representante de la organización",
      adopterName: adopterName.trim(),
      adopterDocument: docNorm ?? doc,
      adopterAddress: address.trim(),
      adopterPhone: phoneNorm ?? phone,
      petName: application.petName,
      petSpecies: application.petSpecies,
      petSex: pet?.sex ?? "HEMBRA",
      petAgeLabel: pet ? ageLabel(pet.ageMonths) : "edad registrada por la organización",
      petIsSterilized: pet?.isSterilized ?? false,
      petIsVaccinated: pet?.isVaccinated ?? false,
      petSpecialCondition: application.petSpecialCondition,
      sterilizationDeadlineDays: sterilizationDays,
      trialPeriodDays: trialDays,
      dateLabel,
    }),
    [newNumber, application, orgName, representative, adopterName, docNorm, doc, address, phoneNorm, phone, pet, sterilizationDays, trialDays, dateLabel],
  );
  const liveClauses = useMemo(() => buildClauses(liveFields), [liveFields]);

  // Un acta reabierta usa EXACTAMENTE lo que se selló (no se recalcula: la mascota pudo cambiar).
  const fields = restored?.fields ?? liveFields;
  const clauses = restored?.clauses ?? liveClauses;
  const contractNumber = restored?.contractNumber ?? newNumber;
  const signature = restored?.signature ?? liveSignature;
  const seal = restored?.seal ?? liveSeal;
  const sealed = seal !== null;

  // Aviso al salir mientras el acta recién sellada no se haya guardado como PDF.
  const mustWarn = liveSeal !== null && !printed;
  useEffect(() => {
    if (!mustWarn) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [mustWarn]);
  useEffect(() => {
    const onAfterPrint = () => setPrinted(true);
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  const ready = Boolean(adopterName.trim().length >= 5 && docNorm && address.trim().length >= 6 && phoneNorm && liveSignature && accept1774 && accept1581 && accept527);

  const onSeal = async () => {
    setError(null);
    try {
      if (!liveSignature) throw new Error("Falta la firma del adoptante.");
      const hash = await sha256Hex(canonicalActa({ fields: liveFields, clauses: liveClauses, signature: liveSignature }));
      const at = new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "long", timeStyle: "medium" });
      setLiveSeal({ hash, at });
      // Primero en el celular (funciona sin señal); después la huella al servidor.
      await saveActa(
        newActaRecord({ applicationId: application.id, contractNumber: newNumber, fields: liveFields, clauses: liveClauses, signature: liveSignature, seal: { hash, at } }),
      ).catch(() => setError("No se pudo guardar el acta en este celular: guarda el PDF ahora mismo."));
      const r = await registerContract({
        applicationId: application.source === "SUPABASE" ? application.id : null,
        petId: application.petId,
        contractNumber: newNumber,
        documentSha256: hash,
        signerName: liveFields.adopterName,
      });
      setServerMsg(r.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo sellar el acta.");
    }
  };

  const confirmLink = seal
    ? buildWhatsAppLink(null, [
        `📜 *Acta de adopción firmada · ${BRAND.name}*`,
        `Radicado: ${contractNumber}`,
        `Animal: ${fields.petName} · ${CITY_INFO[fields.city].chip}`,
        `Adoptante: ${fields.adopterName}`,
        `Sello SHA-256: ${seal.hash}`,
        `Fecha: ${seal.at}`,
        ``,
        `Confirmo desde mi WhatsApp que firmé esta acta y recibí copia en PDF.`,
      ])
    : null;

  if (loadingVault) return <p className="py-10 text-center text-sm text-slate-500">Buscando el acta en este celular…</p>;

  return (
    <div className="space-y-5">
      <section className="tarjeta space-y-4 p-5 print:hidden">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <Scale className="h-6 w-6 text-marca-600" /> Acta de adopción
        </h1>
        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-950">
          Plantilla del piloto pendiente de revisión jurídica antes del lanzamiento. El PDF lo conservan las partes; {BRAND.name} guarda solo la huella SHA-256.
        </p>
        {restored && (
          <div className="space-y-1 rounded-xl bg-marca-50 p-3 text-sm text-marca-950" role="status">
            <p className="font-bold">
              Acta reabierta desde este celular · vence el{" "}
              {new Date(restored.expiresAt).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })}
            </p>
            {verified === true && (
              <p className="flex items-center gap-1.5 text-xs">
                <ShieldCheck className="h-4 w-4" /> Huella verificada: el documento coincide con el sello.
              </p>
            )}
            {verified === false && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                <TriangleAlert className="h-4 w-4" /> La huella no coincide con el documento guardado. No uses esta copia y avisa a la curaduría.
              </p>
            )}
            <p className="text-xs">Guarda el PDF: después de 90 días esta copia se borra del celular.</p>
          </div>
        )}
        <fieldset disabled={sealed} className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="etiqueta">Nombre completo del adoptante</span>
            <input className="campo" value={adopterName} onChange={(e) => setAdopterName(e.target.value)} autoComplete="name" />
          </label>
          <label className="block">
            <span className="etiqueta">Cédula de ciudadanía</span>
            <input className="campo" inputMode="numeric" value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="Solo números" />
            {doc && !docNorm && <span className="text-xs text-rose-700">Entre 5 y 10 dígitos.</span>}
          </label>
          <label className="block">
            <span className="etiqueta">Dirección donde vivirá {application.petName}</span>
            <input className="campo" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
          </label>
          <label className="block">
            <span className="etiqueta">WhatsApp del adoptante</span>
            <input className="campo" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            {phone && !phoneNorm && <span className="text-xs text-rose-700">Celular colombiano de 10 dígitos.</span>}
          </label>
          <label className="block">
            <span className="etiqueta">Quién entrega por la organización</span>
            <input className="campo" value={representative} onChange={(e) => setRepresentative(e.target.value)} placeholder="Nombre y cargo" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="etiqueta">Plazo esterilización (días)</span>
              <input className="campo" type="number" min={15} max={180} value={sterilizationDays} onChange={(e) => setSterilizationDays(Math.min(180, Math.max(15, Number(e.target.value) || 60)))} />
            </label>
            <label className="block">
              <span className="etiqueta">Adopción a prueba</span>
              <select className="campo" value={trialDays} onChange={(e) => setTrialDays(Number(e.target.value))}>
                <option value={0}>Sin periodo</option>
                <option value={14}>14 días</option>
                <option value={21}>21 días</option>
              </select>
            </label>
          </div>
        </fieldset>

        <div>
          <p className="etiqueta mb-2">Firma del adoptante</p>
          {restored ? (
            <p className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600">Firma guardada con el acta sellada (se ve en el documento).</p>
          ) : (
            <SignaturePad disabled={sealed} onChange={setLiveSignature} />
          )}
        </div>

        <fieldset disabled={sealed} className="space-y-2 text-sm">
          {[
            { v: accept1774, s: setAccept1774, t: "Acepto las obligaciones de bienestar, esterilización, no cesión y retorno (Ley 84 de 1989 y Ley 1774 de 2016)." },
            { v: accept1581, s: setAccept1581, t: "Autorizo el tratamiento de mis datos para el seguimiento post-adopción (Ley 1581 de 2012)." },
            { v: accept527, s: setAccept527, t: "Acepto firmar electrónicamente con mi trazo, el sello SHA-256 y mi confirmación por WhatsApp (Ley 527 de 1999)." },
          ].map(({ v, s, t }) => (
            <label key={t} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3">
              <input type="checkbox" checked={v} onChange={(e) => s(e.target.checked)} className="mt-0.5 h-5 w-5 accent-marca-600" />
              <span>{t}</span>
            </label>
          ))}
        </fieldset>

        {!sealed ? (
          <button type="button" disabled={!ready} onClick={() => void onSeal()} className="boton-primario w-full">
            <Lock className="h-4 w-4" /> Firmar y sellar el acta
          </button>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setPrinted(true);
                window.print();
              }}
              className="boton-primario"
            >
              <Printer className="h-4 w-4" /> Guardar PDF / imprimir
            </button>
            {confirmLink && (
              <a href={confirmLink} target="_blank" rel="noopener noreferrer" className="boton-whatsapp">
                <MessageCircle className="h-4 w-4" /> Confirmar firma por WhatsApp
              </a>
            )}
            {phoneNorm && seal && (
              <a
                href={buildWhatsAppLink(toWhatsAppNumber(phoneNorm), [`Hola ${fields.adopterName}, te compartimos el acta ${contractNumber}. Sello: ${seal.hash.slice(0, 16)}…`])}
                target="_blank"
                rel="noopener noreferrer"
                className="boton-secundario sm:col-span-2"
              >
                Enviar radicado al adoptante
              </a>
            )}
          </div>
        )}
        {!ready && !sealed && <p className="text-center text-xs text-slate-500">Completa todos los campos, firma y marca las 3 autorizaciones.</p>}
        {serverMsg && <p className="text-sm text-marca-800">{serverMsg}</p>}
        {error && <p className="text-sm text-rose-700">{error}</p>}
      </section>

      <article className="tarjeta space-y-4 bg-white p-6 text-slate-900 print:rounded-none print:border-0 print:shadow-none sm:p-8">
        <header className="border-b-2 border-slate-900 pb-3">
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">República de Colombia · {CITY_INFO[fields.city].chip}</p>
          <h2 className="text-xl font-extrabold">ACTA DE ADOPCIÓN Y TENENCIA RESPONSABLE</h2>
          <p className="text-xs text-slate-600">Marco jurídico: {LEGAL_FRAMEWORK}</p>
          <p className="mt-1 font-mono text-xs">
            Radicado {contractNumber} · {fields.dateLabel}
          </p>
        </header>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl border border-slate-300 p-3">
            <p className="text-xs font-extrabold uppercase text-slate-600">Adoptante</p>
            <p>{fields.adopterName || "—"}</p>
            <p>C.C. {fields.adopterDocument || "—"}</p>
            <p>{fields.adopterAddress || "—"}</p>
            <p>WhatsApp {fields.adopterPhone || "—"}</p>
          </div>
          <div className="rounded-xl border border-slate-300 p-3">
            <p className="text-xs font-extrabold uppercase text-slate-600">Animal</p>
            <p>
              {fields.petName} · {fields.petSpecies === "PERRO" ? "perro" : "gato"} · {fields.petSex === "HEMBRA" ? "hembra" : "macho"} · {fields.petAgeLabel}
            </p>
            <p>{fields.petIsSterilized ? "Esterilizado(a)" : "Esterilización pendiente"} · {fields.petIsVaccinated ? "vacunas al día" : "vacunación en curso"}</p>
            <p>{fields.petSpecialCondition ?? "Sin condición especial reportada"}</p>
          </div>
        </div>
        <ol className="space-y-2.5 text-sm leading-relaxed">
          {clauses.map((c) => (
            <li key={c.title}>
              <strong>{c.title}.</strong> {c.body}
            </li>
          ))}
        </ol>
        <div className="grid gap-6 border-t-2 border-slate-300 pt-4 sm:grid-cols-2">
          <div>
            <div className="flex h-24 items-center justify-center border-b border-slate-500">
              {signature ? <img src={signature} alt="Firma del adoptante" className="max-h-20" /> : <span className="text-xs italic text-slate-400">Firma pendiente</span>}
            </div>
            <p className="mt-1 text-xs font-bold">{fields.adopterName} · EL ADOPTANTE</p>
          </div>
          <div>
            <div className="flex h-24 flex-col items-center justify-center border-b border-slate-500 text-center">
              <ShieldCheck className="h-6 w-6 text-marca-700" />
              <span className="text-xs font-bold">{fields.orgName}</span>
            </div>
            <p className="mt-1 text-xs font-bold">{fields.orgRepresentative} · LA ORGANIZACIÓN</p>
          </div>
        </div>
        <footer className="rounded-xl bg-slate-100 p-3 font-mono text-[11px] break-all">
          SELLO SHA-256: {seal?.hash ?? "pendiente de firma"} · {seal?.at ?? ""}
        </footer>
      </article>
    </div>
  );
}

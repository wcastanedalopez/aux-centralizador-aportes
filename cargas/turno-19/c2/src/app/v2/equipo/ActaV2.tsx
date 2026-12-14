/**
 * ACTA DE ADOPCIÓN V2 (ActaV4 · ActaMovilV4) en /contrato?solicitud=<id>. Tema noche; el documento se imprime sobre papel.
 *
 * Se conserva TODO lo de la V1 (D-027): los campos, las 3 autorizaciones legales (Leyes 1774, 1581 y 527), la captura de firma,
 * el sello SHA-256, la bóveda IndexedDB de 90 días (nunca el almacenamiento de texto), el número ACTA-ARM-AAAAMMDD-XXXX, el PDF por impresión
 * del navegador y la secuencia "Firmar y sellar el acta" → "Guardar PDF / imprimir", "Confirmar firma por WhatsApp" y
 * "Enviar radicado al adoptante". Funciona sin conexión: el acta se sella y se guarda en este celular sin señal.
 *
 * A1 · QA-04: abrir el acta NO cambia el estado de la solicitud; solo registerContract (al firmar) lo marca APROBADO.
 * PENDIENTE VALIDACIÓN LEGAL: los 4 "Compromisos" de la maqueta (no reemplazan a las 3 autorizaciones) y la firma de la
 * fundación (CUM-06): se muestra el nombre del representante, como hoy. La cédula no llega al servidor.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BRAND } from "@/config/brand";
import { buildClauses, LEGAL_FRAMEWORK, newContractNumber } from "@/data/legal-contrato";
import { AUTORIZACIONES_ACTA, camposDelActa, enlaceConfirmacionActa, enlaceRadicadoAdoptante, etiquetaFirmar, pasosFaltantesActa, sellarActa, sha256Hex, type SelloActa } from "@/lib/acta-solicitud";
import { normalizeCedula, normalizeColombianMobile } from "@/lib/phone";
import { canonicalActa, loadActa, type SealedActa } from "@/lib/retencion-dispositivo";
import { fetchPet, listApplications } from "@/lib/supabase-service";
import type { ApplicationRecord, Pet } from "@/lib/types";
import Button, { BotonEnlace } from "@/ui/v2/Button";
import Chip from "@/ui/v2/Chip";
import Field from "@/ui/v2/Field";
import FirmaPad from "@/ui/v2/FirmaPad";
import Icono from "@/ui/v2/Icono";
import { Check, ClipboardText, CloudArrowUp, LockSimple, PaperPlaneTilt, ShieldCheck, WarningCircle, WhatsappLogo } from "@/ui/v2/iconos/phosphor";
import { clasesBoton } from "@/ui/v2/clases-boton";
import { cn } from "@/ui/v2/cn";
import { useContextoEquipo } from "./contexto";
import { ciudadTexto } from "./equipo-logica";

function Casilla({ marcada, alCambiar, deshabilitada, children }: { marcada: boolean; alCambiar: (v: boolean) => void; deshabilitada: boolean; children: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={marcada}
      disabled={deshabilitada}
      onClick={() => alCambiar(!marcada)}
      className={cn(
        "flex min-h-14 w-full cursor-pointer items-start gap-3 rounded-2xl border-0 px-4 py-3 text-left font-texto text-[15px] leading-snug text-noche-texto",
        marcada ? "bg-noche-seleccion shadow-[inset_0_0_0_1.5px_var(--color-laguna-clara)]" : "bg-noche-2 shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
        "disabled:cursor-default disabled:opacity-80",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("mt-0.5 flex size-6 flex-none items-center justify-center rounded-md text-tinta", marcada ? "bg-durazno-500" : "bg-transparent shadow-[inset_0_0_0_2px_var(--color-noche-control)]")}
      >
        {marcada && <Icono nombre={Check} tamano={16} />}
      </span>
      <span>{children}</span>
    </button>
  );
}

function Seccion({ id, titulo, apoyo, children }: { id: string; titulo: string; apoyo?: string; children: React.ReactNode }) {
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

const DIAS_PRUEBA = [
  { dias: 0, etiqueta: "Sin periodo" },
  { dias: 14, etiqueta: "14 días" },
  { dias: 21, etiqueta: "21 días" },
];

function FormularioActa({ application, pet, orgName }: { application: ApplicationRecord; pet: Pet | null; orgName: string }) {
  const [numeroNuevo] = useState(() => newContractNumber(application.petCity));
  // La fecha se fija al abrir el acta: el documento sellado no cambia si pasa la medianoche.
  const [fecha] = useState(() => new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" }));
  const [nombre, setNombre] = useState(application.applicantName);
  const [cedula, setCedula] = useState("");
  const [direccion, setDireccion] = useState("");
  const [celular, setCelular] = useState(application.applicantWhatsapp);
  const [representante, setRepresentante] = useState("");
  const [plazo, setPlazo] = useState(60);
  const [prueba, setPrueba] = useState(0);
  const [firmaViva, setFirmaViva] = useState<string | null>(null);
  const [a1774, setA1774] = useState(false);
  const [a1581, setA1581] = useState(false);
  const [a527, setA527] = useState(false);
  const [selloVivo, setSelloVivo] = useState<SelloActa | null>(null);
  const [mensajeServidor, setMensajeServidor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Acta reabierta desde la bóveda del celular (QA-05).
  const [restaurada, setRestaurada] = useState<SealedActa | null>(null);
  const [verificada, setVerificada] = useState<boolean | null>(null);
  const [buscando, setBuscando] = useState(true);
  const [impresa, setImpresa] = useState(false);
  const [sellando, setSellando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void loadActa(application.id)
      .then(async (a) => {
        if (!vivo || !a) return;
        setRestaurada(a);
        setNombre(a.fields.adopterName);
        setCedula(a.fields.adopterDocument);
        setDireccion(a.fields.adopterAddress);
        setCelular(a.fields.adopterPhone);
        setRepresentante(a.fields.orgRepresentative);
        setPlazo(a.fields.sterilizationDeadlineDays);
        setPrueba(a.fields.trialPeriodDays);
        setA1774(true);
        setA1581(true);
        setA527(true);
        const hash = await sha256Hex(canonicalActa(a)).catch(() => null);
        if (vivo) setVerificada(hash === a.seal.hash);
      })
      .finally(() => {
        if (vivo) setBuscando(false);
      });
    return () => {
      vivo = false;
    };
  }, [application.id]);

  const cedulaNorm = normalizeCedula(cedula);
  const celularNorm = normalizeColombianMobile(celular);

  const camposVivos = useMemo(
    () =>
      camposDelActa({
        numero: numeroNuevo,
        aplicacion: application,
        pet,
        organizacion: orgName,
        representante,
        nombre,
        cedulaNormalizada: cedulaNorm,
        cedulaCruda: cedula,
        direccion,
        celularNormalizado: celularNorm,
        celularCrudo: celular,
        plazoEsterilizacion: plazo,
        diasPrueba: prueba,
        fecha,
      }),
    [numeroNuevo, application, pet, orgName, representante, nombre, cedulaNorm, cedula, direccion, celularNorm, celular, plazo, prueba, fecha],
  );
  const clausulasVivas = useMemo(() => buildClauses(camposVivos), [camposVivos]);

  // Un acta reabierta usa EXACTAMENTE lo que se selló (no se recalcula: el animal pudo cambiar).
  const campos = restaurada?.fields ?? camposVivos;
  const clausulas = restaurada?.clauses ?? clausulasVivas;
  const numero = restaurada?.contractNumber ?? numeroNuevo;
  const firma = restaurada?.signature ?? firmaViva;
  const sello = restaurada?.seal ?? selloVivo;
  const sellada = sello !== null;

  // Aviso al salir mientras el acta recién sellada no se haya guardado como PDF.
  const avisarAlSalir = selloVivo !== null && !impresa;
  useEffect(() => {
    if (!avisarAlSalir) return;
    const alSalir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, [avisarAlSalir]);
  useEffect(() => {
    const despuesDeImprimir = () => setImpresa(true);
    window.addEventListener("afterprint", despuesDeImprimir);
    return () => window.removeEventListener("afterprint", despuesDeImprimir);
  }, []);

  const faltan = pasosFaltantesActa({ nombre, cedulaValida: Boolean(cedulaNorm), direccion, celularValido: Boolean(celularNorm), firma: Boolean(firmaViva), autorizaciones: [a1774, a1581, a527] });
  const lista = faltan === 0;

  const sellar = async () => {
    setError(null);
    setSellando(true);
    try {
      if (!firmaViva) throw new Error("Falta la firma del adoptante.");
      const r = await sellarActa({
        aplicacion: application,
        numero: numeroNuevo,
        campos: camposVivos,
        clausulas: clausulasVivas,
        firma: firmaViva,
        alSellar: setSelloVivo,
        alFallarGuardado: () => setError("No se pudo guardar el acta en este celular: guarda el PDF ahora mismo."),
      });
      setMensajeServidor(r.mensaje);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo sellar el acta.");
    } finally {
      setSellando(false);
    }
  };

  const enlaceConfirmar = sello ? enlaceConfirmacionActa(campos, numero, sello) : null;
  const enlaceRadicado = sello ? enlaceRadicadoAdoptante(celularNorm, campos, numero, sello) : null;

  if (buscando) {
    return (
      <p role="status" className="py-10 text-center text-[15px] text-noche-texto-2">
        Buscando el acta en este celular…
      </p>
    );
  }

  const botones = !sellada ? (
    <Button tamano="grande" anchoCompleto disabled={!lista || sellando} cargando={sellando} textoCargando="Sellando el acta…" icono={<Icono nombre={LockSimple} tamano={20} />} onClick={() => void sellar()}>
      {etiquetaFirmar(faltan)}
    </Button>
  ) : (
    <div className="flex flex-col gap-2.5">
      <Button
        tamano="grande"
        anchoCompleto
        icono={<Icono nombre={ClipboardText} tamano={20} />}
        onClick={() => {
          setImpresa(true);
          window.print();
        }}
      >
        Guardar PDF / imprimir
      </Button>
      {enlaceConfirmar && (
        <a href={enlaceConfirmar} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario", "normal", true)}>
          <Icono nombre={WhatsappLogo} tamano={20} />
          Confirmar firma por WhatsApp
        </a>
      )}
      {enlaceRadicado && (
        <a href={enlaceRadicado} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario", "normal", true)}>
          <Icono nombre={PaperPlaneTilt} tamano={20} />
          Enviar radicado al adoptante
        </a>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-6">
      <div className="flex flex-col gap-3 print:hidden">
        <nav aria-label="Ruta" className="hidden items-center gap-2 text-sm text-noche-texto-2 lg:flex">
          <Link to="/panel#solicitudes" className="text-laguna-clara">
            Solicitudes
          </Link>
          <span aria-hidden="true">/</span>
          <span>
            {application.applicantName} → {application.petName}
          </span>
          <span aria-hidden="true">/</span>
          <b className="font-semibold text-noche-texto">Acta</b>
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-display text-[32px] leading-[1.05] font-bold tracking-[-1.2px] lg:text-[44px] lg:tracking-[-1.6px]">Acta de adopción</h1>
          <Chip icono={<Icono nombre={CloudArrowUp} tamano={14} />}>Funciona sin conexión</Chip>
        </div>
        <p className="m-0 max-w-[680px] text-[15px] leading-relaxed text-noche-texto-2">
          {application.applicantName} → {application.petName} · {ciudadTexto(application.petCity)}. Se guarda en este celular y el PDF queda aquí 90 días.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex flex-col gap-5 print:hidden">
          <p role="note" className="m-0 rounded-2xl bg-semaforo-amarillo-fondo p-3.5 text-[13px] leading-relaxed text-semaforo-amarillo">
            Plantilla del piloto pendiente de revisión jurídica antes del lanzamiento. El PDF lo conservan las partes; {BRAND.name} guarda solo la huella SHA-256.
          </p>
          {restaurada && (
            <div role="status" className="flex flex-col gap-1 rounded-2xl bg-semaforo-verde-fondo p-4 text-[15px] text-semaforo-verde">
              <p className="m-0 font-bold">
                Acta reabierta desde este celular · vence el{" "}
                {new Date(restaurada.expiresAt).toLocaleDateString("es-CO", { day: "2-digit", month: "long", year: "numeric" })}
              </p>
              {verificada === true && (
                <p className="m-0 flex items-center gap-1.5 text-[13px]">
                  <Icono nombre={ShieldCheck} tamano={16} /> Huella verificada: el documento coincide con el sello.
                </p>
              )}
              {verificada === false && (
                <p className="m-0 flex items-center gap-1.5 text-[13px] font-semibold text-semaforo-rojo">
                  <Icono nombre={WarningCircle} tamano={16} /> La huella no coincide con el documento guardado. No uses esta copia y avisa a la curaduría.
                </p>
              )}
              <p className="m-0 text-[13px]">Guarda el PDF: después de 90 días esta copia se borra del celular.</p>
            </div>
          )}

          <Seccion id="acta-adoptante" titulo="Adoptante">
            <fieldset disabled={sellada} className="m-0 grid gap-4 border-0 p-0 sm:grid-cols-2">
              <Field etiqueta="Nombre completo del adoptante" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
              <Field
                etiqueta="Cédula de ciudadanía"
                inputMode="numeric"
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                placeholder="Solo números"
                error={cedula && !cedulaNorm ? "Entre 5 y 10 dígitos." : null}
                ayuda="Solo va en el acta: no se envía al servidor."
              />
              <Field etiqueta={`Dirección donde vivirá ${application.petName}`} value={direccion} onChange={(e) => setDireccion(e.target.value)} autoComplete="street-address" />
              <Field etiqueta="WhatsApp del adoptante" inputMode="tel" value={celular} onChange={(e) => setCelular(e.target.value)} error={celular && !celularNorm ? "Celular colombiano de 10 dígitos." : null} />
              <Field etiqueta="Quién entrega por la organización" value={representante} onChange={(e) => setRepresentante(e.target.value)} placeholder="Nombre y cargo" className="sm:col-span-2" />
              <Field
                etiqueta="Plazo esterilización (días)"
                type="number"
                min={15}
                max={180}
                value={plazo}
                onChange={(e) => setPlazo(Math.min(180, Math.max(15, Number(e.target.value) || 60)))}
              />
              <div role="radiogroup" aria-label="Adopción a prueba" className="flex flex-col gap-2">
                <span className="text-[15px] font-semibold">Adopción a prueba</span>
                <div className="flex flex-wrap gap-2">
                  {DIAS_PRUEBA.map((p) => (
                    <button
                      key={p.dias}
                      type="button"
                      role="radio"
                      aria-checked={prueba === p.dias}
                      onClick={() => setPrueba(p.dias)}
                      className={cn(
                        "min-h-11 cursor-pointer rounded-[14px] border-0 px-4 font-texto text-[15px] font-semibold disabled:cursor-default",
                        prueba === p.dias ? "bg-noche-texto text-noche" : "bg-noche-2 text-noche-texto shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
                      )}
                    >
                      {p.etiqueta}
                    </button>
                  ))}
                </div>
              </div>
            </fieldset>
          </Seccion>

          <Seccion id="acta-autorizaciones" titulo="Autorizaciones" apoyo="Se leen en voz alta y se marcan juntos">
            <div className="flex flex-col gap-2.5">
              <Casilla marcada={a1774} alCambiar={setA1774} deshabilitada={sellada}>
                {AUTORIZACIONES_ACTA[0].texto}
              </Casilla>
              <Casilla marcada={a1581} alCambiar={setA1581} deshabilitada={sellada}>
                {AUTORIZACIONES_ACTA[1].texto}
              </Casilla>
              <Casilla marcada={a527} alCambiar={setA527} deshabilitada={sellada}>
                {AUTORIZACIONES_ACTA[2].texto}
              </Casilla>
            </div>
          </Seccion>

          <Seccion id="acta-firma" titulo="Firma del adoptante" apoyo="Con el dedo o el mouse">
            {restaurada ? (
              <p className="m-0 rounded-2xl bg-noche-2 p-3.5 text-[13px] text-noche-texto-2">Firma guardada con el acta sellada (se ve en el documento).</p>
            ) : (
              <FirmaPad deshabilitado={sellada} onChange={setFirmaViva} />
            )}
          </Seccion>

          <div className="flex flex-col gap-3">
            {botones}
            {!lista && !sellada && <p className="m-0 text-center text-[13px] text-noche-texto-3">Completa todos los campos, firma y marca las 3 autorizaciones.</p>}
            {mensajeServidor && (
              <p role="status" className="m-0 text-[15px] text-semaforo-verde">
                {mensajeServidor}
              </p>
            )}
            {error && (
              <p role="alert" className="m-0 flex items-start gap-2 text-[15px] font-semibold text-semaforo-rojo">
                <Icono nombre={WarningCircle} tamano={18} />
                {error}
              </p>
            )}
          </div>
        </div>

        <article
          aria-label="Vista previa del acta"
          className="flex flex-col gap-4 rounded-[28px] bg-blanco p-6 text-tinta shadow-sombra-2 print:rounded-none print:p-0 print:shadow-none sm:p-8 lg:sticky lg:top-6"
        >
          <header className="border-b-2 border-tinta pb-3">
            <p className="m-0 text-[11px] font-bold tracking-widest text-texto-2 uppercase">República de Colombia · {ciudadTexto(campos.city)}</p>
            <h2 className="m-0 font-display text-xl font-bold">ACTA DE ADOPCIÓN Y TENENCIA RESPONSABLE</h2>
            <p className="m-0 text-xs text-texto-2">Marco jurídico: {LEGAL_FRAMEWORK}</p>
            <p className="mt-1 mb-0 font-codigo text-xs">
              Radicado {numero} · {campos.dateLabel}
            </p>
          </header>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-texto-3 p-3">
              <p className="m-0 text-xs font-extrabold text-texto-2 uppercase">Adoptante</p>
              <p className="m-0">{campos.adopterName || "—"}</p>
              <p className="m-0">C.C. {campos.adopterDocument || "—"}</p>
              <p className="m-0">{campos.adopterAddress || "—"}</p>
              <p className="m-0">WhatsApp {campos.adopterPhone || "—"}</p>
            </div>
            <div className="rounded-xl border border-texto-3 p-3">
              <p className="m-0 text-xs font-extrabold text-texto-2 uppercase">Animal</p>
              <p className="m-0">
                {campos.petName} · {campos.petSpecies === "PERRO" ? "perro" : "gato"} · {campos.petSex === "HEMBRA" ? "hembra" : "macho"} · {campos.petAgeLabel}
              </p>
              <p className="m-0">
                {campos.petIsSterilized ? "Esterilizado(a)" : "Esterilización pendiente"} · {campos.petIsVaccinated ? "vacunas al día" : "vacunación en curso"}
              </p>
              <p className="m-0">{campos.petSpecialCondition ?? "Sin condición especial reportada"}</p>
            </div>
          </div>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm leading-relaxed">
            {clausulas.map((c) => (
              <li key={c.title}>
                <strong>{c.title}.</strong> {c.body}
              </li>
            ))}
          </ol>
          <div className="grid gap-6 border-t-2 border-texto-3 pt-4 sm:grid-cols-2">
            <div>
              <div className="flex h-24 items-center justify-center border-b border-texto-2">
                {firma ? <img src={firma} alt="Firma del adoptante" className="max-h-20" /> : <span className="text-xs italic text-texto-2">Firma pendiente</span>}
              </div>
              <p className="mt-1 mb-0 text-xs font-bold">{campos.adopterName} · EL ADOPTANTE</p>
            </div>
            <div>
              <div className="flex h-24 flex-col items-center justify-center border-b border-texto-2 text-center">
                <Icono nombre={ShieldCheck} tamano={24} className="text-laguna-700" />
                <span className="text-xs font-bold">{campos.orgName}</span>
              </div>
              <p className="mt-1 mb-0 text-xs font-bold">{campos.orgRepresentative} · LA ORGANIZACIÓN</p>
            </div>
          </div>
          <footer className="rounded-xl bg-superficie p-3 font-codigo text-[11px] break-all">
            SELLO SHA-256: {sello?.hash ?? "pendiente de firma"} · {sello?.at ?? ""}
          </footer>
        </article>
      </div>
    </div>
  );
}

export default function ActaV2() {
  const { membership } = useContextoEquipo();
  const [params] = useSearchParams();
  const solicitud = params.get("solicitud");
  const [estado, setEstado] = useState<{ app: ApplicationRecord | null; pet: Pet | null; cargando: boolean }>({ app: null, pet: null, cargando: true });

  useEffect(() => {
    let vivo = true;
    void (async () => {
      const apps = await listApplications().catch(() => []);
      const app = solicitud ? (apps.find((a) => a.id === solicitud) ?? null) : (apps.find((a) => a.status === "APROBADO") ?? null);
      const pet = app ? await fetchPet(app.petId).catch(() => null) : null;
      if (vivo) setEstado({ app, pet, cargando: false });
    })();
    return () => {
      vivo = false;
    };
  }, [solicitud]);

  if (estado.cargando)
    return (
      <p role="status" className="py-10 text-center text-[15px] text-noche-texto-2">
        Cargando solicitud…
      </p>
    );
  if (!estado.app)
    return (
      <section className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[28px] bg-noche-1 p-7 text-center shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
        <h1 className="m-0 font-display text-[24px] leading-tight font-bold tracking-[-0.6px]">Abre el acta desde el Semáforo</h1>
        <p className="m-0 text-[15px] text-noche-texto-2">En el panel, toca “Abrir acta” en una solicitud verde o amarilla.</p>
        <BotonEnlace to="/panel#solicitudes" className="mt-2">
          Ir al Semáforo
        </BotonEnlace>
      </section>
    );

  return <FormularioActa key={estado.app.id} application={estado.app} pet={estado.pet} orgName={estado.pet?.orgName ?? membership.orgName ?? "La organización"} />;
}

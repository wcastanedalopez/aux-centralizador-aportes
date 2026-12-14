/**
 * POSTULACIÓN V2 (S6 · D3, D-023) dentro de /mascota/:id?postular=<tipo>. Maquetas PostulacionV4 y PostulacionMovilV4.
 * 3 pasos: "Tu hogar" (del test; "Editar" repite el test) → "Tus datos" → "Antes de enviar".
 * Las validaciones, las 5 casillas (desmarcadas), el honeypot y el payload de submitApplication son los de la V1,
 * importados de src/lib/ficha-solicitud.ts. Sin patio, horario ni cédula (el backend no los recibe).
 * Los errores van junto al campo (Field): es el único uso del rojo.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useApp } from "@/app/AppContext";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import { MAX_LARGO_NOMBRE_ADOPTANTE, NOMBRE_ADOPTANTE_POR_DEFECTO } from "@/lib/borrador-test";
import {
  armarPayloadSolicitud,
  casillasPendientesSolicitud,
  COMPROMISOS_INICIALES,
  compromisosDeMascota,
  evaluarAccionesFicha,
  puedeEnviarSolicitud,
  requiereCompromisosTenencia,
  validarCelularSolicitud,
  type CompromisosMascota,
} from "@/lib/ficha-solicitud";
import type { MatchResult } from "@/lib/matching-engine";
import { submitApplication } from "@/lib/supabase-service";
import type { AdopterProfile, ApplicationType, Pet } from "@/lib/types";
import AnilloAfinidad from "@/ui/v2/AnilloAfinidad";
import Button from "@/ui/v2/Button";
import Card from "@/ui/v2/Card";
import Field from "@/ui/v2/Field";
import Icono from "@/ui/v2/Icono";
import ListenButton from "@/ui/v2/ListenButton";
import { ArrowRight, Check, HouseLine, PencilSimple, UsersThree } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { useCromado } from "../publica/cromado";
import { BarraEnfocada, COLUMNA_ENFOCADA, IconoAtras, PieFijo } from "./Enfoque";
import { FotoAnimal } from "./comunes";
import { encabezadoTipoPostulacion, etiquetaBotonPostulacion, resumenHogarPostulacion } from "./postulacion-logica";
import type { EnvioPostulacion } from "./tipos-envio";

const PASOS = ["Tu hogar", "Tus datos", "Antes de enviar"] as const;

function Casilla({ marcada, onCambiar, children, describedBy }: { marcada: boolean; onCambiar: (v: boolean) => void; children: ReactNode; describedBy?: string }) {
  return (
    <label
      className={cn(
        "flex min-h-16 cursor-pointer items-start gap-3.5 rounded-[18px] px-4 py-3.5 text-[15px] leading-[1.45]",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-laguna-700",
        marcada ? "bg-laguna-50 shadow-[inset_0_0_0_2px_var(--color-laguna-700)]" : "bg-blanco shadow-[inset_0_0_0_1.5px_var(--color-linea)]",
      )}
    >
      <input type="checkbox" checked={marcada} onChange={(e) => onCambiar(e.target.checked)} aria-describedby={describedBy} className="mt-0.5 size-6 flex-none cursor-pointer accent-laguna-700" />
      <span>{children}</span>
    </label>
  );
}

export default function PostulacionV2({
  pet,
  profile,
  match,
  tipo: tipoSolicitado,
  onSalir,
  onEnviado,
}: {
  pet: Pet;
  profile: AdopterProfile;
  match: MatchResult;
  tipo: ApplicationType;
  onSalir: string;
  onEnviado: (r: EnvioPostulacion) => void;
}) {
  useCromado("enfocado");
  const { setProfile } = useApp();
  const navigate = useNavigate();
  // DOM-02: aunque la URL pida otra cosa, con bandera de bienestar solo se postula para apadrinar.
  const tipo = evaluarAccionesFicha(profile, match, tipoSolicitado, pet.name).tipoSeleccionado;
  const [paso, setPaso] = useState(1);
  const [nombre, setNombre] = useState(profile.fullName && profile.fullName !== NOMBRE_ADOPTANTE_POR_DEFECTO ? profile.fullName : "");
  const [nombreEditado, setNombreEditado] = useState(false);
  const [telefono, setTelefono] = useState(profile.whatsapp ?? "");
  const [tocado, setTocado] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [checks, setChecks] = useState<CompromisosMascota>(COMPROMISOS_INICIALES);
  const [mayor, setMayor] = useState(false);
  const [consent, setConsent] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const campoTelefono = useRef<HTMLDivElement>(null);
  const primera = useRef(true);

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    titulo.current?.focus();
    window.scrollTo?.(0, 0);
  }, [paso]);

  const celular = validarCelularSolicitud(telefono, tocado);
  const normalizado = celular.normalizado;
  const pendientes = casillasPendientesSolicitud({ tipo, checks, adult: mayor, consent });
  const puede = puedeEnviarSolicitud({ profile, match, tipo, normalizedPhone: normalizado, checks, adult: mayor, consent, sending: enviando });
  const hogar = resumenHogarPostulacion(profile);
  const sexoTexto = pet.sex === "HEMBRA" ? "Hembra" : "Macho";

  const editarTest = () => navigate("/test", { state: { desde: `/mascota/${pet.id}?postular=${tipo}`, motivo: "editar-test" } });

  const continuar = () => {
    if (paso === 2 && !normalizado) {
      setTocado(true);
      campoTelefono.current?.querySelector("input")?.focus();
      return;
    }
    setPaso((p) => Math.min(3, p + 1));
  };

  const enviar = async () => {
    if (!puede || !normalizado) return;
    setEnviando(true);
    setFallo(null);
    const { perfilActualizado, payload } = armarPayloadSolicitud({
      pet,
      profile,
      fullName: nombreEditado ? nombre : undefined,
      normalizedPhone: normalizado,
      tipo,
      match,
      consent,
      honeypot,
    });
    setProfile(perfilActualizado);
    const r = await submitApplication(payload);
    setEnviando(false);
    if (r.ok) onEnviado({ ...r, perfil: perfilActualizado, tipo });
    else setFallo(r.message);
  };

  const compromisos = requiereCompromisosTenencia(tipo) ? compromisosDeMascota(pet) : [];
  const lectura = [...compromisos.map((c) => c.t), TEXTOS_ADOPTANTE.mayorDeEdad.casilla, TEXTOS_ADOPTANTE.consentimiento.antesDelEnlace + TEXTOS_ADOPTANTE.consentimiento.enlace + TEXTOS_ADOPTANTE.consentimiento.despuesDelEnlace].join(" ");

  return (
    <div className="flex min-h-dvh flex-col" data-prueba="postulacion">
      <BarraEnfocada salirA={onSalir}>
        <ol className="m-0 flex list-none items-center justify-center gap-2 p-0 lg:gap-4" aria-label="Pasos de la postulación">
          {PASOS.map((p, i) => {
            const n = i + 1;
            const hecho = n < paso;
            const actual = n === paso;
            return (
              <li key={p} aria-current={actual ? "step" : undefined} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-7 flex-none items-center justify-center rounded-full font-display text-[13px] font-bold",
                    actual ? "bg-laguna-700 text-blanco" : hecho ? "bg-salvia-100 text-salvia-700" : "bg-superficie text-texto-2",
                  )}
                >
                  {hecho ? <Icono nombre={Check} tamano={14} /> : n}
                </span>
                <span className={cn("text-sm font-semibold", actual ? "text-tinta" : "hidden text-texto-2 lg:inline")}>
                  {p}
                  <span className="sr-only">{hecho ? " (listo)" : actual ? " (paso actual)" : ""}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </BarraEnfocada>

      <div className={cn(COLUMNA_ENFOCADA, "flex-1 pt-6 pb-8 lg:pt-10")}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
          <div className="flex max-w-[640px] flex-col gap-6">
            <div className="m-0 flex items-center gap-3 text-[15px] text-texto-2">
              <span className="overflow-hidden rounded-[14px]">
                <FotoAnimal pet={pet} className="size-14" />
              </span>
              <span className="flex flex-1 flex-col">
                <span>{encabezadoTipoPostulacion(tipo)}</span>
                <b className="text-tinta">
                  {pet.name} · {sexoTexto} · {pet.city}
                </b>
              </span>
              <AnilloAfinidad valor={match.score} tamano={44} />
            </div>
            <p className="m-0 rounded-[18px] bg-laguna-50 p-3.5 text-[15px] leading-normal text-laguna-900">Tus datos solo los ve esta fundación. Puedes pedir que los borremos cuando quieras.</p>

            <span className="text-sm font-semibold text-laguna-700">Paso {paso} de 3</span>

            {paso === 1 && (
              <section className="flex flex-col gap-4" aria-labelledby="p1">
                <header>
                  <h1 id="p1" ref={titulo} tabIndex={-1} className="m-0 font-display text-[30px] leading-tight font-bold tracking-[-1px] outline-none lg:text-[40px]">
                    Confirma tu hogar
                  </h1>
                  <p className="m-0 mt-1 text-[16px] text-texto-2">Lo tomamos de tu test. Corrige si algo cambió.</p>
                </header>
                <Card como="div" radio={22} className="flex items-center gap-3.5 p-4" data-prueba="resumen-vivienda">
                  <span className="flex-none text-laguna-700">
                    <Icono nombre={HouseLine} duo acento="laguna-100" tamano={28} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm text-texto-2">Vivienda</span>
                    <b>{hogar.vivienda}</b>
                    {hogar.detalleVivienda && <span className="text-sm text-texto-2">{hogar.detalleVivienda}</span>}
                  </span>
                  <Button variante="fantasma" tamano="compacto" onClick={editarTest} icono={<Icono nombre={PencilSimple} tamano={16} />} aria-label="Editar vivienda (repite el test)">
                    Editar
                  </Button>
                </Card>
                <Card como="div" radio={22} className="flex items-center gap-3.5 p-4" data-prueba="resumen-convivencia">
                  <span className="flex-none text-laguna-700">
                    <Icono nombre={UsersThree} duo acento="laguna-100" tamano={28} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm text-texto-2">Quiénes viven</span>
                    <b className="font-medium">{hogar.convivencia}</b>
                  </span>
                  <Button variante="fantasma" tamano="compacto" onClick={editarTest} icono={<Icono nombre={PencilSimple} tamano={16} />} aria-label="Editar quiénes viven (repite el test)">
                    Editar
                  </Button>
                </Card>
              </section>
            )}

            {paso === 2 && (
              <section className="flex flex-col gap-5" aria-labelledby="p2">
                <header>
                  <h1 id="p2" ref={titulo} tabIndex={-1} className="m-0 font-display text-[30px] leading-tight font-bold tracking-[-1px] outline-none lg:text-[40px]">
                    Tus datos
                  </h1>
                </header>
                <Field
                  etiqueta="Nombre completo"
                  opcional
                  value={nombre}
                  maxLength={MAX_LARGO_NOMBRE_ADOPTANTE}
                  autoComplete="name"
                  onChange={(e) => {
                    setNombre(e.target.value);
                    setNombreEditado(true);
                  }}
                />
                <div ref={campoTelefono}>
                  <Field
                    etiqueta="Celular con WhatsApp"
                    obligatorio
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="300 123 4567"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    onBlur={() => setTocado(telefono.length > 0)}
                    error={celular.error}
                    ayuda={celular.ayuda ?? `Solo lo verá la fundación de ${pet.name}.`}
                  />
                </div>
                {/* Campo trampa anti-bots: invisible para personas (igual que la V1). */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} className="hidden" aria-hidden />
              </section>
            )}

            {paso === 3 && (
              <section className="flex flex-col gap-4" aria-labelledby="p3">
                <header className="flex flex-wrap items-center justify-between gap-3">
                  <h1 id="p3" ref={titulo} tabIndex={-1} className="m-0 font-display text-[30px] leading-tight font-bold tracking-[-1px] outline-none lg:text-[40px]">
                    Antes de enviar
                  </h1>
                  <ListenButton texto={lectura} />
                </header>
                <div className="flex flex-col gap-3">
                  {compromisos.map(({ k, t }) => (
                    <Casilla key={k} marcada={checks[k]} onCambiar={(v) => setChecks((c) => ({ ...c, [k]: v }))}>
                      {t}
                    </Casilla>
                  ))}
                  <div className="flex flex-col gap-1.5">
                    <Casilla marcada={mayor} onCambiar={setMayor} describedBy="ayuda-menores">
                      {TEXTOS_ADOPTANTE.mayorDeEdad.casilla}
                    </Casilla>
                    <p id="ayuda-menores" className="m-0 px-1 text-sm leading-normal text-texto-2">
                      {TEXTOS_ADOPTANTE.mayorDeEdad.ayudaMenores}
                    </p>
                  </div>
                  <Casilla marcada={consent} onCambiar={setConsent}>
                    {TEXTOS_ADOPTANTE.consentimiento.antesDelEnlace}
                    <Link to="/privacidad" className="font-semibold underline">
                      {TEXTOS_ADOPTANTE.consentimiento.enlace}
                    </Link>
                    {TEXTOS_ADOPTANTE.consentimiento.despuesDelEnlace}
                  </Casilla>
                </div>
                <p className="m-0 flex items-center gap-2 text-sm text-texto-2">
                  <Icono nombre={Check} tamano={16} />
                  Las casillas empiezan desmarcadas: tú decides.
                </p>
                {fallo && (
                  <p role="alert" className="m-0 rounded-[18px] bg-ambar-50 p-3.5 text-[15px] font-semibold text-ambar-700">
                    {fallo}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      <PieFijo
        atras={
          <Button variante="secundario" tamano="grande" onClick={() => (paso === 1 ? navigate(onSalir) : setPaso((p) => p - 1))} icono={<IconoAtras />}>
            Atrás
          </Button>
        }
        principal={
          paso < 3 ? (
            <Button tamano="grande" anchoCompleto onClick={continuar} iconoFinal={<Icono nombre={ArrowRight} tamano={20} />}>
              Continuar
            </Button>
          ) : (
            <Button tamano="grande" anchoCompleto disabled={!puede} cargando={enviando} textoCargando="Enviando…" onClick={() => void enviar()}>
              {etiquetaBotonPostulacion(pendientes)}
            </Button>
          )
        }
      />
    </div>
  );
}

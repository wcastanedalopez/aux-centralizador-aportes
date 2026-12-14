/**
 * INGRESO V2 (S5 · D2; maquetas IngresoV4 ≥ 1024 px e IngresoMovilV4) en /ingresar.
 * - Reutiliza sendLoginCode, verifyLoginCode, refreshMembership y getMembership SIN cambiarlos.
 * - "Persona" o "Equipo" solo cambian el texto y el tema; NUNCA los permisos: el rol sale
 *   de la membresía (my_membership). Sin cuentas de persona (D-022): sin
 *   VITE_UI_V2_PREVIEW la pantalla empieza en el correo del flujo "Equipo" (tema noche).
 *   Con PREVIEW aparece la elección, marcada como demostración.
 * - En celular, el panel de arriba se encoge al pasar al correo (440 → 150 px).
 * - El panel lleva la foto de Luna (autorizada por su familia, D-063; escritorio 50% 68%, celular
 *   50% 88%). Con `autorizada: false` en src/data/historias.ts vuelve a la mascota (D-030).
 * - Modo Demo: igual que la V1 ("Modo demo · Ir al Semáforo").
 */
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useApp } from "@/app/AppContext";
import { FOTOS_HOGAR } from "@/data/historias";
import { UI_V2_PREVIEW } from "@/lib/entorno";
import { sendLoginCode, verifyLoginCode } from "@/lib/supabase-service";
import Button, { BotonEnlace } from "@/ui/v2/Button";
import Field from "@/ui/v2/Field";
import FotoAutorizada from "@/ui/v2/FotoAutorizada";
import Icono from "@/ui/v2/Icono";
import { CasaFamilia, Logo, Perrito } from "@/ui/v2/marca/Marca";
import { ArrowLeft, ArrowRight, Buildings, Check, Heart, Key, WarningCircle } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import CodigoOtp from "./CodigoOtp";
import { codigoCompleto, LARGO_CODIGO, nombreRol, SEGUNDOS_REENVIO } from "./otp-logica";

type Paso = "tipo" | "correo" | "codigo";
type Quien = "persona" | "equipo";

const CORREO_VALIDO = /^\S+@\S+\.\S+$/;
const VACIAS = () => Array.from({ length: LARGO_CODIGO }, () => "");

function PanelMascota({ paso }: { paso: Paso }) {
  const alto = paso === "tipo" ? "h-[440px]" : "h-[150px]";
  const luna = FOTOS_HOGAR.ingreso;
  return (
    <>
      {/* Celular y tableta: panel superior que se encoge al pasar al correo */}
      <div data-panel="mascota-movil" className={cn("relative flex-none overflow-hidden bg-linear-160 from-laguna-700 to-laguna-900 transition-[height] duration-450 ease-entrada lg:hidden", alto)}>
        {luna.autorizada ? (
          <>
            <span className="absolute inset-0">
              <FotoAutorizada foto={luna} encuadre={luna.encuadreMovil} sizes="100vw" />
            </span>
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[40%] bg-linear-to-b from-noche/55 to-noche/0" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%] bg-linear-to-t from-noche/55 to-noche/0" />
          </>
        ) : (
          <>
            <span aria-hidden="true" className="absolute -right-10 -bottom-16 size-64 rounded-full bg-blanco/6" />
            <span aria-hidden="true" className={cn("absolute right-4 transition-[bottom,opacity] duration-450 ease-entrada", paso === "tipo" ? "bottom-16 opacity-100" : "bottom-6 opacity-90")}>
              <CasaFamilia tamano={paso === "tipo" ? 120 : 64} />
            </span>
            <span aria-hidden="true" className={cn("absolute transition-[bottom] duration-450 ease-entrada", paso === "tipo" ? "bottom-10 left-6" : "-bottom-24 left-1/2 -ml-16")}>
              <Perrito tamano={paso === "tipo" ? 210 : 130} />
            </span>
          </>
        )}
        <Link to="/" aria-label="Aleya, inicio" className="absolute top-4 left-5 flex items-center gap-2.5 text-blanco no-underline">
          <Logo tamano={28} />
          <b className="font-display text-xl font-bold tracking-[-0.5px]">aleya</b>
        </Link>
        <span className={cn("absolute top-[58px] left-5 flex items-center gap-2 rounded-full bg-blanco/18 px-3 py-1.5 text-[13px] font-semibold text-blanco backdrop-blur-[10px] transition-opacity", paso === "tipo" ? "opacity-100" : "opacity-0")} aria-hidden={paso !== "tipo"}>
          <Icono nombre={Key} tamano={14} />
          Sin contraseñas: un código cada vez
        </span>
      </div>
      {/* Escritorio: panel lateral con la foto de Luna (o la mascota) */}
      <aside className="relative my-4 ml-4 hidden min-h-[720px] overflow-hidden rounded-[36px] bg-linear-160 from-laguna-700 to-laguna-900 lg:block">
        {luna.autorizada ? (
          <>
            <span className="absolute inset-0">
              <FotoAutorizada foto={luna} sizes="50vw" />
            </span>
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[30%] bg-linear-to-b from-noche/50 to-noche/0" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-linear-to-t from-noche/80 to-noche/0" />
          </>
        ) : (
          <>
            <span aria-hidden="true" className="absolute -top-24 -right-24 size-96 rounded-full bg-blanco/6" />
            <span aria-hidden="true" className="absolute top-36 right-14">
              <CasaFamilia tamano={170} />
            </span>
            <span aria-hidden="true" className="absolute top-44 left-12">
              <Perrito tamano={250} />
            </span>
          </>
        )}
        <Link to="/" aria-label="Aleya, inicio" className="absolute top-7 left-8 flex items-center gap-2.5 text-blanco no-underline">
          <Logo tamano={32} />
          <b className="font-display text-[22px] font-bold tracking-[-0.5px]">aleya</b>
        </Link>
        <div className="absolute right-9 bottom-9 left-9 flex flex-col gap-3.5 text-blanco">
          <span className="flex items-center gap-2 self-start rounded-full bg-blanco/18 px-3 py-1.5 text-[13px] font-semibold backdrop-blur-[10px]">
            <Icono nombre={Key} tamano={14} />
            Sin contraseñas
          </span>
          <b className="font-display text-[40px] leading-[1.05] font-bold tracking-[-1.4px]">Un código de 6 dígitos cada vez que entras.</b>
          <span className="text-base text-blanco/86">Más seguro y sin nada que recordar.</span>
        </div>
      </aside>
    </>
  );
}

function BotonAtras({ onClick, a }: { onClick?: () => void; a?: string }) {
  const clases = "-ml-3 flex size-12 flex-none cursor-pointer items-center justify-center rounded-2xl border-0 bg-transparent text-inherit hover:bg-superficie noche:hover:bg-noche-2";
  if (a)
    return (
      <Link to={a} aria-label="Atrás" className={clases}>
        <Icono nombre={ArrowLeft} tamano={22} />
      </Link>
    );
  return (
    <button type="button" aria-label="Atrás" onClick={onClick} className={clases}>
      <Icono nombre={ArrowLeft} tamano={22} />
    </button>
  );
}

function Tarjeta({ children }: { children: ReactNode }) {
  return <div className="my-auto flex animate-paso flex-col gap-4 rounded-[32px] bg-durazno-100 p-8 text-tinta noche:bg-noche-1 noche:text-noche-texto lg:p-10">{children}</div>;
}

function Listo({ titulo, texto, boton = "Ir al Semáforo" }: { titulo: string; texto: string; boton?: string }) {
  return (
    <Tarjeta>
      <span className="flex size-[72px] items-center justify-center rounded-full bg-laguna-700 text-blanco noche:bg-durazno-500 noche:text-tinta">
        <Icono nombre={Check} tamano={34} />
      </span>
      <h1 className="m-0 text-[34px] leading-[1.02] font-bold tracking-[-1.2px] [overflow-wrap:anywhere] lg:text-[44px] lg:tracking-[-1.6px]">{titulo}</h1>
      <p className="m-0 text-[17px] leading-normal opacity-85">{texto}</p>
      <BotonEnlace to="/panel" tamano="grande" className="mt-3" iconoFinal={<Icono nombre={ArrowRight} tamano={18} />}>
        {boton}
      </BotonEnlace>
    </Tarjeta>
  );
}

export default function IngresoV2() {
  const { demo, membership, refreshMembership } = useApp();
  const navigate = useNavigate();
  const [paso, setPaso] = useState<Paso>(UI_V2_PREVIEW ? "tipo" : "correo");
  const [quien, setQuien] = useState<Quien>("equipo");
  const [correo, setCorreo] = useState("");
  const [casillas, setCasillas] = useState<string[]>(VACIAS);
  const [ocupado, setOcupado] = useState(false);
  const [errorCorreo, setErrorCorreo] = useState<string | null>(null);
  const [errorCodigo, setErrorCodigo] = useState<string | null>(null);
  const [espera, setEspera] = useState(0);
  const [reenviado, setReenviado] = useState(false);

  useEffect(() => {
    if (espera <= 0) return;
    const t = window.setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [espera]);

  // Tema: "Equipo" en noche; la elección y "Persona" (solo PREVIEW) en día. No cambia permisos.
  const noche = paso !== "tipo" && quien === "equipo";
  const codigo = codigoCompleto(casillas);

  const enviar = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!CORREO_VALIDO.test(correo)) {
      setErrorCorreo("Escribe un correo válido, por ejemplo nombre@fundacion.org.");
      return;
    }
    setOcupado(true);
    setErrorCorreo(null);
    try {
      await sendLoginCode(correo);
      setCasillas(VACIAS());
      setErrorCodigo(null);
      setEspera(SEGUNDOS_REENVIO);
      setPaso("codigo");
    } catch (err) {
      setErrorCorreo(err instanceof Error ? err.message : "No se pudo enviar el código.");
    } finally {
      setOcupado(false);
    }
  };

  const reenviar = async () => {
    setOcupado(true);
    setErrorCodigo(null);
    try {
      await sendLoginCode(correo);
      setEspera(SEGUNDOS_REENVIO);
      setReenviado(true);
    } catch (err) {
      setErrorCodigo(err instanceof Error ? err.message : "No se pudo enviar el código.");
    } finally {
      setOcupado(false);
    }
  };

  const verificar = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!codigo) return;
    setOcupado(true);
    setErrorCodigo(null);
    try {
      await verifyLoginCode(correo, codigo);
      await refreshMembership();
      navigate("/panel");
    } catch (err) {
      setErrorCodigo(err instanceof Error ? err.message : "Código inválido.");
    } finally {
      setOcupado(false);
    }
  };

  let contenido: ReactNode;
  if (demo) {
    contenido = <Listo titulo="Modo demo" texto="Sin base de datos conectada entras automáticamente como curaduría para probar todo el flujo." />;
  } else if (membership) {
    const zona = [nombreRol(membership.role), membership.orgName].filter(Boolean).join(" · ");
    contenido = <Listo titulo={membership.email ? `Hola, ${membership.email}` : "Hola"} texto={`Tu zona: ${zona}. Solo verás las herramientas de tu rol.`} />;
  } else if (paso === "tipo") {
    contenido = (
      <div className="flex flex-1 animate-paso flex-col">
        <h1 className="m-0 mb-2 text-4xl leading-none font-bold tracking-[-1.4px] lg:mb-3 lg:text-[52px] lg:tracking-[-2px]">Ingresa a tu cuenta</h1>
        <p className="m-0 mb-[22px] text-base text-texto-2 lg:mb-9 lg:text-lg">Elige cómo participas en Aleya.</p>
        {[
          { q: "persona" as const, t: "Persona", d: "Adoptar, apadrinar o ser hogar de paso", i: Heart, f: "bg-durazno-50", a: "durazno-100" as const },
          { q: "equipo" as const, t: "Equipo", d: "Fundación o curaduría · solo con invitación", i: Buildings, f: "bg-laguna-50", a: "laguna-100" as const },
        ].map((x) => (
          <button
            key={x.q}
            type="button"
            onClick={() => {
              setQuien(x.q);
              setPaso("correo");
            }}
            className="mb-2.5 flex min-h-[84px] cursor-pointer items-center gap-3.5 rounded-[22px] border border-linea bg-blanco px-4 text-left font-texto text-tinta transition-[transform,box-shadow] duration-250 ease-toque hover:-translate-y-1 hover:shadow-sombra-1 lg:mb-3 lg:min-h-24 lg:gap-4 lg:rounded-3xl lg:px-[22px]"
          >
            <span className={cn("flex size-12 flex-none items-center justify-center rounded-2xl lg:size-14 lg:rounded-[18px]", x.f)}>
              <Icono nombre={x.i} duo acento={x.a} tamano={26} />
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <b className="flex items-center gap-2 font-display text-lg font-bold lg:text-xl">
                {x.t}
                {x.q === "persona" && <span className="rounded-full bg-superficie px-2 py-0.5 font-texto text-xs font-semibold text-texto-2">Demostración</span>}
              </b>
              <span className="text-sm text-texto-3 lg:text-[15px]">{x.d}</span>
            </span>
            <Icono nombre={ArrowRight} tamano={20} />
          </button>
        ))}
        <p className="m-0 mt-auto flex gap-2 pt-7 text-sm leading-normal text-texto-3">
          <span className="flex-none">
            <Icono nombre={WarningCircle} tamano={18} />
          </span>
          Elegir aquí no da permisos: lo que ves adentro depende de tu cuenta y de tu invitación.
        </p>
      </div>
    );
  } else if (paso === "correo") {
    const equipo = quien === "equipo";
    contenido = (
      <form noValidate onSubmit={(e) => void enviar(e)} className="flex flex-1 animate-paso flex-col">
        {UI_V2_PREVIEW ? <BotonAtras onClick={() => setPaso("tipo")} /> : <BotonAtras a="/" />}
        <h1 className="mt-3 mb-[22px] text-[34px] leading-[1.02] font-bold tracking-[-1.2px] lg:mt-6 lg:mb-7 lg:text-5xl lg:leading-none lg:tracking-[-1.8px]">{equipo ? "Correo de tu invitación" : "¿Cuál es tu correo?"}</h1>
        <Field
          etiqueta="Correo"
          obligatorio
          type="email"
          inputMode="email"
          autoComplete="email"
          value={correo}
          onChange={(e) => {
            setCorreo(e.target.value);
            setErrorCorreo(null);
          }}
          error={errorCorreo}
          ayuda={equipo ? "Usa el correo con el que tu fundación o curaduría te invitó. No hay registro abierto." : "Te enviaremos un código de 6 dígitos. Sin contraseñas."}
        />
        <Button type="submit" tamano="grande" anchoCompleto cargando={ocupado} textoCargando="Enviando…" disabled={!CORREO_VALIDO.test(correo)} className="mt-auto lg:mt-10">
          Enviar código
        </Button>
      </form>
    );
  } else {
    contenido = (
      <form noValidate onSubmit={(e) => void verificar(e)} className="flex flex-1 animate-paso flex-col">
        <BotonAtras onClick={() => setPaso("correo")} />
        <h1 className="mt-3 mb-2 text-[34px] leading-[1.02] font-bold tracking-[-1.2px] lg:mt-6 lg:mb-3 lg:text-5xl lg:leading-none lg:tracking-[-1.8px]">Escribe el código</h1>
        <p className="m-0 mb-[22px] text-base text-texto-3 noche:text-noche-texto-2 lg:mb-7 lg:text-[17px]">
          Lo enviamos a <b className="text-tinta noche:text-noche-texto">{correo}</b>.
        </p>
        <CodigoOtp casillas={casillas} onCambio={(c) => { setCasillas(c); setErrorCodigo(null); }} error={errorCodigo} deshabilitado={ocupado} />
        <p className="m-0 mt-3.5 text-[15px] text-texto-3 noche:text-noche-texto-2" aria-live="polite">
          ¿No llegó? Revisa spam ·{" "}
          {espera > 0 ? (
            <span className="font-semibold text-tinta noche:text-noche-texto">
              Reenviar en {Math.floor(espera / 60)}:{String(espera % 60).padStart(2, "0")}
            </span>
          ) : (
            <button type="button" onClick={() => void reenviar()} disabled={ocupado} className="min-h-11 cursor-pointer border-0 bg-transparent p-0 font-texto text-[15px] font-semibold text-tinta underline noche:text-noche-texto">
              Reenviar código
            </button>
          )}
          {reenviado && espera > 0 && <span className="block text-sm">Te enviamos un código nuevo.</span>}
        </p>
        <Button type="submit" tamano="grande" anchoCompleto cargando={ocupado} textoCargando="Verificando…" disabled={!codigo} className="mt-auto lg:mt-10">
          Ingresar
        </Button>
      </form>
    );
  }

  return (
    <div data-tema={noche || demo || membership ? "noche" : "dia"} className="flex min-h-dvh flex-col overflow-x-clip bg-papel font-texto text-tinta transition-colors duration-400 noche:bg-noche noche:text-noche-texto lg:grid lg:grid-cols-2">
      <PanelMascota paso={demo || membership ? "correo" : paso} />
      <main id="contenido" tabIndex={-1} className="relative -mt-6 flex flex-1 flex-col rounded-t-[28px] bg-papel px-5 pt-7 pb-6 outline-none noche:bg-noche lg:m-0 lg:items-center lg:justify-center lg:rounded-none lg:bg-transparent lg:p-12 noche:lg:bg-transparent">
        <div className="flex w-full max-w-[440px] flex-1 flex-col lg:min-h-[560px] lg:flex-none">{contenido}</div>
      </main>
    </div>
  );
}

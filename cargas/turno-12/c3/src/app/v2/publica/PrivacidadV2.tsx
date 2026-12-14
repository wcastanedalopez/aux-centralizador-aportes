/**
 * POLÍTICA DE DATOS V2 (S5 · D2) en /privacidad: el MISMO texto legal de la V1
 * (src/data/politica-privacidad.ts y src/config/responsable.ts, sin tocar), con el estilo nuevo.
 * - Los títulos conservan los ids "pol-<id>" (CaminoACasa los usa como puntos).
 * - Avisos de "pendiente" y de revisión legal en ámbar, como en la V1.
 * - "Borrar todo de este celular" en tinta, no en rojo (nada rojo hacia el adoptante, D-021);
 *   misma acción que la V1: removeAllAppKeys + wipeVault + perfil en null.
 */
import { useState } from "react";
import { useApp } from "@/app/AppContext";
import { CONSENT_VERSION } from "@/config/brand";
import { camposPendientes } from "@/config/responsable";
import {
  CONSERVACION,
  CONSULTA_PASOS,
  contactoResponsable,
  DERECHOS_ART8,
  POLITICA_VERSION,
  POLITICA_VIGENCIA,
  RECLAMO_PASOS,
  SECCIONES,
  TRATAMIENTOS,
  type Seccion,
} from "@/data/politica-privacidad";
import { entornoActual, escudoCompartidoActivo } from "@/lib/entorno";
import { wipeVault } from "@/lib/offline-vault";
import { removeAllAppKeys } from "@/lib/safe-storage";
import Button from "@/ui/v2/Button";
import Icono from "@/ui/v2/Icono";
import { CheckCircle, ShieldCheck, Warning, X } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { ANTETITULO, CONTENEDOR, TITULO_PAGINA } from "./estilo";

function AvisoAmbar({ children }: { children: string }) {
  return (
    <p role="status" className="m-0 flex items-start gap-2.5 rounded-[20px] bg-ambar-50 p-4 font-semibold text-ambar-700">
      <span className="mt-0.5 flex-none">
        <Icono nombre={Warning} tamano={18} />
      </span>
      <span>{children}</span>
    </p>
  );
}

const PENDIENTE = "Datos del responsable pendientes. Esta política no puede usarse con datos reales hasta completarlos.";

function Cuerpo({ s, pendientes, compartido }: { s: Seccion; pendientes: boolean; compartido: boolean }) {
  switch (s.id) {
    case "responsable":
      return (
        <>
          {pendientes && <AvisoAmbar>{PENDIENTE}</AvisoAmbar>}
          <dl className="m-0 grid gap-x-5 gap-y-1.5 rounded-[20px] bg-superficie p-5 sm:grid-cols-[auto_1fr]">
            {contactoResponsable().map((c) => (
              <div key={c.campo} className="contents">
                <dt className="font-semibold">{c.etiqueta}</dt>
                <dd className={cn("m-0", c.pendiente && "font-semibold text-ambar-700")}>{c.valor}</dd>
              </div>
            ))}
          </dl>
        </>
      );
    case "tratamiento":
      return (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {TRATAMIENTOS.map((t) => (
            <li key={t.id} className="flex flex-col gap-1.5 rounded-[20px] bg-blanco p-5 shadow-[inset_0_0_0_1px_var(--color-linea)]">
              <p className="m-0 font-display text-lg font-bold">{t.titulo}</p>
              <p className="m-0">
                <b>Qué datos:</b> {t.datos}
              </p>
              <p className="m-0">
                <b>Para qué:</b> {t.finalidad}
              </p>
              <p className="m-0">
                <b>Dónde quedan:</b> {t.donde}
              </p>
            </li>
          ))}
        </ul>
      );
    case "escudo":
      return compartido ? <AvisoAmbar>Función en revisión legal: en esta demo con datos ficticios el Escudo sí cruza reportes entre organizaciones.</AvisoAmbar> : null;
    case "conservacion":
      return (
        // Tabla desplazable en celular: alcanzable con teclado (tabIndex 0) y con nombre propio.
        <div role="region" aria-label="Tabla: cuánto tiempo guardamos cada dato" tabIndex={0} className="overflow-x-auto rounded-[20px] bg-blanco shadow-[inset_0_0_0_1px_var(--color-linea)] focus-visible:outline-2 focus-visible:outline-offset-3">
          <table className="w-full border-collapse text-left text-[14px] sm:text-[15px]">
            <thead>
              <tr className="bg-superficie">
                <th className="px-4 py-3 font-semibold">Dato</th>
                <th className="px-4 py-3 font-semibold">Dónde</th>
                <th className="px-4 py-3 font-semibold">Cuánto tiempo</th>
              </tr>
            </thead>
            <tbody>
              {CONSERVACION.map((c) => (
                <tr key={c.dato} className="border-t border-linea align-top">
                  <td className="px-4 py-3">{c.dato}</td>
                  <td className="px-4 py-3">{c.donde}</td>
                  <td className="px-4 py-3">{c.plazo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "derechos":
      return (
        <ol className="m-0 flex list-[lower-alpha] flex-col gap-1.5 pl-6">
          {DERECHOS_ART8.map((d) => (
            <li key={d.literal}>{d.texto}</li>
          ))}
        </ol>
      );
    case "consultas-reclamos":
      return (
        <>
          <h3 className="m-0 text-lg font-bold">Consultas</h3>
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-6">
            {CONSULTA_PASOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <h3 className="m-0 text-lg font-bold">Reclamos</h3>
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-6">
            {RECLAMO_PASOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </>
      );
    default:
      return null;
  }
}

export default function PrivacidadV2() {
  const { setProfile } = useApp();
  const [listo, setListo] = useState(false);
  const pendientes = camposPendientes().length > 0;
  const compartido = escudoCompartidoActivo(entornoActual());

  const borrar = async () => {
    removeAllAppKeys();
    await wipeVault().catch(() => undefined);
    setProfile(null);
    setListo(true);
  };

  return (
    <article className={cn(CONTENEDOR, "pt-7 pb-16 lg:pt-14 lg:pb-24")}>
      <div className="mx-auto flex max-w-[760px] flex-col gap-10 text-[16px] leading-relaxed lg:text-[17px]">
        <header className="flex flex-col gap-3">
          <span className={cn(ANTETITULO, "flex items-center gap-2")}>
            <Icono nombre={ShieldCheck} duo acento="salvia-100" tamano={20} />
            Tus datos
          </span>
          <h1 className={TITULO_PAGINA}>Política de tratamiento de datos personales</h1>
          <p className="m-0 text-sm text-texto-3">
            Versión {POLITICA_VERSION} · vigente desde el {POLITICA_VIGENCIA} · Ley 1581 de 2012 y Decreto 1074 de 2015 · Texto de autorización vigente: {CONSENT_VERSION}
          </p>
          {pendientes && <AvisoAmbar>{PENDIENTE}</AvisoAmbar>}
        </header>

        {SECCIONES.map((s) => (
          <section key={s.id} aria-labelledby={`pol-${s.id}`} className="flex scroll-mt-32 flex-col gap-3">
            <h2 id={`pol-${s.id}`} className="m-0 scroll-mt-32 text-[24px] leading-[1.15] font-bold tracking-[-0.6px] lg:text-[30px]">
              {s.titulo}
            </h2>
            {s.parrafos?.map((p) => (
              <p key={p} className="m-0">
                {p}
              </p>
            ))}
            <Cuerpo s={s} pendientes={pendientes} compartido={compartido} />
          </section>
        ))}

        <section aria-labelledby="borrar-datos" className="flex flex-col gap-3 rounded-[28px] bg-durazno-50 p-6 lg:p-8">
          <h2 id="borrar-datos" className="m-0 scroll-mt-32 text-[24px] leading-[1.15] font-bold tracking-[-0.6px] lg:text-[30px]">
            Borrar mis datos de este celular
          </h2>
          <p className="m-0">Elimina tu perfil del test, borradores, la bandeja de salida y las actas guardadas en este navegador.</p>
          <Button variante="secundario" onClick={() => void borrar()} icono={<Icono nombre={X} tamano={18} />} className="self-start">
            Borrar todo de este celular
          </Button>
          {listo && (
            <p role="status" className="m-0 flex items-center gap-2 font-semibold text-salvia-700">
              <Icono nombre={CheckCircle} tamano={18} />
              Listo: no queda ningún dato tuyo en este celular.
            </p>
          )}
        </section>
      </div>
    </article>
  );
}

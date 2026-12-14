/**
 * POLÍTICA DE TRATAMIENTO DE DATOS (Ley 1581 de 2012) + borrado local.
 * Fase A4 · CUM-01: el texto vive en src/data/politica-privacidad.ts (zona segura)
 * y los datos del responsable en src/config/responsable.ts. Mientras haya
 * campos en [PENDIENTE], esta página lo avisa (el build estricto ni siquiera compila).
 */
import { useState } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { CONSENT_VERSION } from "@/config/brand";
import { camposPendientes } from "@/config/responsable";
import { useApp } from "@/app/AppContext";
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

function AvisoPendiente() {
  return (
    <p role="status" className="flex items-start gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>Datos del responsable pendientes. Esta política no puede usarse con datos reales hasta completarlos.</span>
    </p>
  );
}

function Cuerpo({ s, pendientes, compartido }: { s: Seccion; pendientes: boolean; compartido: boolean }) {
  switch (s.id) {
    case "responsable":
      return (
        <>
          {pendientes && <AvisoPendiente />}
          <dl className="grid gap-x-4 gap-y-1 rounded-2xl bg-slate-50 p-4 sm:grid-cols-[auto_1fr]">
            {contactoResponsable().map((c) => (
              <div key={c.campo} className="contents">
                <dt className="font-semibold">{c.etiqueta}</dt>
                <dd className={c.pendiente ? "font-bold text-amber-800" : ""}>{c.valor}</dd>
              </div>
            ))}
          </dl>
        </>
      );
    case "tratamiento":
      return (
        <ul className="space-y-3">
          {TRATAMIENTOS.map((t) => (
            <li key={t.id} className="rounded-2xl border border-slate-200 p-3">
              <p className="font-bold">{t.titulo}</p>
              <p>
                <strong>Qué datos:</strong> {t.datos}
              </p>
              <p>
                <strong>Para qué:</strong> {t.finalidad}
              </p>
              <p>
                <strong>Dónde quedan:</strong> {t.donde}
              </p>
            </li>
          ))}
        </ul>
      );
    case "escudo":
      return compartido ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Función en revisión legal: en esta demo con datos ficticios el Escudo sí cruza reportes entre organizaciones.</span>
        </p>
      ) : null;
    case "conservacion":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-300">
                <th className="py-1 pr-2">Dato</th>
                <th className="py-1 pr-2">Dónde</th>
                <th className="py-1">Cuánto tiempo</th>
              </tr>
            </thead>
            <tbody>
              {CONSERVACION.map((c) => (
                <tr key={c.dato} className="border-b border-slate-100 align-top">
                  <td className="py-1 pr-2">{c.dato}</td>
                  <td className="py-1 pr-2">{c.donde}</td>
                  <td className="py-1">{c.plazo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "derechos":
      return (
        <ol className="list-[lower-alpha] space-y-1 pl-5">
          {DERECHOS_ART8.map((d) => (
            <li key={d.literal}>{d.texto}</li>
          ))}
        </ol>
      );
    case "consultas-reclamos":
      return (
        <>
          <p className="font-bold">Consultas</p>
          <ul className="list-disc space-y-1 pl-5">
            {CONSULTA_PASOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <p className="font-bold">Reclamos</p>
          <ul className="list-disc space-y-1 pl-5">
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

export default function Privacidad() {
  const { setProfile } = useApp();
  const [done, setDone] = useState(false);
  const pendientes = camposPendientes().length > 0;
  const compartido = escudoCompartidoActivo(entornoActual());

  const wipe = async () => {
    removeAllAppKeys();
    await wipeVault().catch(() => undefined);
    setProfile(null);
    setDone(true);
  };

  return (
    <article className="tarjeta mx-auto max-w-3xl space-y-4 p-6 text-sm leading-relaxed sm:p-8">
      <h1 className="text-2xl font-extrabold">Política de tratamiento de datos personales</h1>
      <p className="text-xs text-slate-500">
        Versión {POLITICA_VERSION} · vigente desde el {POLITICA_VIGENCIA} · Ley 1581 de 2012 y Decreto 1074 de 2015 · Texto de autorización vigente:{" "}
        {CONSENT_VERSION}
      </p>
      {pendientes && <AvisoPendiente />}

      {SECCIONES.map((s) => (
        <section key={s.id} aria-labelledby={`pol-${s.id}`} className="space-y-2">
          <h2 id={`pol-${s.id}`} className="font-extrabold">
            {s.titulo}
          </h2>
          {s.parrafos?.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <Cuerpo s={s} pendientes={pendientes} compartido={compartido} />
        </section>
      ))}

      <div className="rounded-2xl bg-rose-50 p-4">
        <h2 className="font-extrabold text-rose-900">Borrar mis datos de este celular</h2>
        <p className="mt-1 text-rose-900">Elimina tu perfil del test, borradores, la bandeja de salida y las actas guardadas en este navegador.</p>
        <button type="button" onClick={() => void wipe()} className="boton mt-3 bg-rose-600 text-white hover:bg-rose-700">
          <Trash2 className="h-4 w-4" /> Borrar todo de este celular
        </button>
        {done && <p className="mt-2 font-semibold text-rose-900">Listo: no queda ningún dato tuyo en este celular.</p>}
      </div>
    </article>
  );
}

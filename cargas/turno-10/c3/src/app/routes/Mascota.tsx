/**
 * FICHA DEL ANIMAL + DESBLOQUEO ÉTICO PROGRESIVO (anti-impulso).
 * El botón de postular permanece bloqueado hasta que la persona confirma
 * explícitamente los compromisos de ESTE animal (casillas desmarcadas por
 * defecto: un consentimiento pre-marcado no es válido).
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, CircleCheck, HandHeart, Lock, MessageCircle, Share2, ShieldCheck, Sparkles, Stethoscope, TriangleAlert, Unlock } from "lucide-react";
import { BRAND, CITY_INFO } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import DimensionBars from "@/components/DimensionBars";
import { MatchBadge } from "@/components/PetCard";
import {
  armarPayloadSolicitud,
  COMPROMISOS_INICIALES,
  compromisosCompletos,
  compromisosDeMascota,
  enlaceWhatsAppFundacion,
  evaluarAccionesFicha,
  intencionInicialMascota,
  puedeEnviarSolicitud,
  requiereCompromisosTenencia,
  validarCelularSolicitud,
  type CompromisosMascota,
} from "@/lib/ficha-solicitud";
import { ageLabel, STATUS_CHIP } from "@/lib/pet-labels";
import { matchPetWithProfile } from "@/lib/matching-engine";
import { shareOrDownloadCard } from "@/lib/share-card";
import { fetchPet, submitApplication } from "@/lib/supabase-service";
import type { ApplicationType, Pet } from "@/lib/types";
import { textosParaAdoptante } from "@/lib/razones-adoptante";

const INTENTS: Array<{ id: ApplicationType; label: string }> = [
  { id: "ADOPCION", label: "🏡 Adoptar" },
  { id: "HOGAR_DE_PASO", label: "🛟 Hogar de paso" },
  { id: "APADRINAMIENTO", label: "💛 Apadrinar" },
];

export default function Mascota() {
  const { id } = useParams();
  const { profile, setProfile } = useApp();
  const [pet, setPet] = useState<Pet | null | undefined>(undefined);
  const [intent, setIntent] = useState<ApplicationType>("ADOPCION");
  const [checks, setChecks] = useState<CompromisosMascota>(COMPROMISOS_INICIALES);
  const [consent, setConsent] = useState(false);
  // CUM-05: declaración de mayoría de edad, obligatoria y desmarcada por defecto.
  const [adult, setAdult] = useState(false);
  const [phone, setPhone] = useState(profile?.whatsapp ?? "");
  const [honeypot, setHoneypot] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (id)
      fetchPet(id).then((p) => {
        if (!alive) return;
        setPet(p);
        if (p) setIntent(intencionInicialMascota(p.status));
      });
    return () => {
      alive = false;
    };
  }, [id]);

  const match = useMemo(() => (pet && profile ? matchPetWithProfile(pet, profile) : null), [pet, profile]);
  const textos = useMemo(() => (match && profile ? textosParaAdoptante(match, profile) : null), [match, profile]);

  if (pet === undefined) return <p className="py-10 text-center text-sm text-slate-500">Cargando…</p>;
  if (pet === null)
    return (
      <div className="tarjeta mx-auto max-w-md p-6 text-center">
        <p className="font-bold">No encontramos este animal. Puede que ya tenga familia.</p>
        <Link to="/catalogo" className="boton-primario mt-4">
          Ver catálogo
        </Link>
      </div>
    );

  const validacionCelular = validarCelularSolicitud(phone);
  const normalizedPhone = validacionCelular.normalizado;
  // S2 · DOM-02: con una bandera de bienestar solo se ofrece "Apadrinar" (la 0006 lo impide en el servidor).
  const estadoAcciones = evaluarAccionesFicha(profile, match, intent, pet.name);
  const { permitidos, soloApadrinar, tipoSeleccionado: tipo, adopcionBloqueada: adoptionBlocked } = estadoAcciones;
  const needsChecks = requiereCompromisosTenencia(tipo);
  const checksOk = compromisosCompletos(tipo, checks);
  const canSubmit = puedeEnviarSolicitud({ profile, match, tipo, normalizedPhone, checks, adult, consent, sending });
  const petUrl = `${window.location.origin}/mascota/${pet.id}`;

  const onSubmit = async () => {
    if (!profile || !match || !normalizedPhone) return;
    setSending(true);
    const { perfilActualizado, payload } = armarPayloadSolicitud({
      pet,
      profile,
      normalizedPhone,
      tipo,
      match,
      consent,
      honeypot,
    });
    setProfile(perfilActualizado);
    const r = await submitApplication(payload);
    setResult(r);
    setSending(false);
  };

  const waLink =
    profile && match && normalizedPhone
      ? enlaceWhatsAppFundacion(pet, { ...profile, whatsapp: normalizedPhone }, match, tipo)
      : null;

  return (
    <div className="space-y-5 animar-entrada">
      <Link to="/catalogo" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600">
        <ArrowLeft className="h-4 w-4" /> Catálogo
      </Link>

      <article className="tarjeta overflow-hidden">
        <div className="flex snap-x snap-mandatory overflow-x-auto bg-slate-100">
          {pet.photos.map((src, i) => (
            <img key={src} src={src} alt={`${pet.name}, foto ${i + 1}`} crossOrigin="anonymous" className="aspect-[4/3] w-full shrink-0 snap-center object-cover sm:w-1/2" />
          ))}
        </div>
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            {match && <MatchBadge match={match} />}
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_CHIP[pet.status].cls}`}>{STATUS_CHIP[pet.status].label}</span>
            <span className="rounded-full bg-arena-100 px-2.5 py-1 text-xs font-semibold">{CITY_INFO[pet.city].chip}</span>
          </div>
          <div>
            <h1 className="text-3xl font-extrabold">{pet.name}</h1>
            <p className="text-sm text-slate-600">
              {pet.species === "PERRO" ? "Perro" : "Gato"} · {pet.sex === "HEMBRA" ? "hembra" : "macho"} · {ageLabel(pet.ageMonths)} · tamaño{" "}
              {pet.size === "PEQUENO" ? "pequeño" : pet.size.toLowerCase()}
            </p>
            <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
              {pet.orgName}
              {pet.orgVerified && <ShieldCheck className="h-4 w-4 text-marca-600" aria-label="Organización verificada" />}
            </p>
          </div>
          <p className="leading-relaxed text-slate-800">{pet.story}</p>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className={`rounded-full px-2.5 py-1 ${pet.isSterilized ? "bg-marca-50 text-marca-800" : "bg-amber-50 text-amber-900"}`}>
              {pet.isSterilized ? "Esterilizado(a)" : "Esterilización pendiente (obligatoria)"}
            </span>
            <span className={`rounded-full px-2.5 py-1 ${pet.isVaccinated ? "bg-marca-50 text-marca-800" : "bg-amber-50 text-amber-900"}`}>
              {pet.isVaccinated ? "Vacunas al día" : "Vacunación en curso"}
            </span>
            {pet.requiresEnclosedYard && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-sky-900">Necesita patio cerrado</span>}
          </div>
          {pet.specialCondition && (
            <p className="flex items-start gap-2 rounded-2xl bg-sky-50 p-3 text-sm text-sky-950">
              <Stethoscope className="mt-0.5 h-4 w-4 shrink-0" /> {pet.specialCondition}
            </p>
          )}
          <p className="rounded-2xl bg-arena-100 p-3 text-xs text-slate-700">{CITY_INFO[pet.city].context}</p>

          <button
            type="button"
            onClick={() =>
              shareOrDownloadCard(pet, petUrl)
                .then((r) => setShareMsg(r === "compartida" ? "¡Compartida!" : "Imagen descargada: súbela a tu estado de WhatsApp."))
                .catch(() => setShareMsg("No se pudo generar la tarjeta en este celular."))
            }
            className="boton-secundario w-full sm:w-auto"
          >
            <Share2 className="h-4 w-4" /> Tarjeta para estados de WhatsApp
          </button>
          {shareMsg && <p className="text-xs text-slate-600">{shareMsg}</p>}
        </div>
      </article>

      {!profile ? (
        <Link to="/test" className="flex items-center justify-between rounded-2xl bg-marca-600 p-5 text-white">
          <span className="font-bold">Haz el test de 2 minutos para ver si {pet.name} es compatible con tu hogar</span>
          <Sparkles className="h-5 w-5" />
        </Link>
      ) : (
        match && (
          <section className="tarjeta space-y-4 p-5 sm:p-6">
            <h2 className="text-lg font-extrabold">Compatibilidad con tu hogar</h2>
            <DimensionBars vector={profile.vector} compare={pet.vector} vectorLabel="Tú" compareLabel={pet.name} />
            {/* S4 · D-021: solo textos para el adoptante (nunca knock-outs ni foundationMessage: esos son del panel). */}
            <ul className="space-y-1.5 text-sm">
              {textos!.aTenerEnCuenta.map((a) => (
                <li key={a} className="flex gap-2 text-amber-900">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {a}
                </li>
              ))}
              {textos!.fortalezas.map((s) => (
                <li key={s} className="flex gap-2 text-marca-800">
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" /> {s}
                </li>
              ))}
            </ul>
            {textos!.mensajesBanderas.map((m) => (
              <p key={m} className="rounded-2xl bg-sky-50 p-3 text-sm text-sky-950">
                {m}
              </p>
            ))}
          </section>
        )
      )}

      {profile && match && (
        <section className="tarjeta space-y-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            {checksOk ? <Unlock className="h-5 w-5 text-marca-600" /> : <Lock className="h-5 w-5 text-amber-600" />} Postularme con conciencia
          </h2>
          <div className="flex flex-wrap gap-2">
            {INTENTS.filter((i) => permitidos.includes(i.id)).map((i) => (
              <button
                key={i.id}
                type="button"
                onClick={() => setIntent(i.id)}
                aria-pressed={tipo === i.id}
                className={`pildora ${tipo === i.id ? "border-marca-600 bg-marca-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
              >
                {i.label}
              </button>
            ))}
          </div>

          {soloApadrinar && (
            <div className="rounded-2xl bg-marca-50 p-4 text-sm text-marca-950" data-prueba="solo-apadrinar">
              <p className="flex items-center gap-2 font-bold">
                <HandHeart className="h-4 w-4" /> {TEXTOS_ADOPTANTE.soloApadrinar.titulo}
              </p>
              <p className="mt-1">{TEXTOS_ADOPTANTE.soloApadrinar.detalle.replace("{nombre}", pet.name)}</p>
            </div>
          )}

          {adoptionBlocked && estadoAcciones.mensajeAdopcionBloqueada && (
            <p className="rounded-2xl bg-arena-100 p-3 text-sm text-slate-800">{estadoAcciones.mensajeAdopcionBloqueada}</p>
          )}

          {tipo === "APADRINAMIENTO" && (
            <div className="rounded-2xl bg-marca-50 p-4 text-sm text-marca-950">
              <p className="flex items-center gap-2 font-bold">
                <HandHeart className="h-4 w-4" /> Apadrinar a {pet.name}
              </p>
              {pet.orgVerified && pet.donationChannel ? (
                <p className="mt-1">
                  Canal oficial verificado: <strong>{pet.donationChannel}</strong>. {BRAND.name} no recibe dinero: aporta directo y pide el soporte del gasto
                  (factura veterinaria) por WhatsApp.
                </p>
              ) : (
                <p className="mt-1">Esta organización aún no tiene canal de aportes verificado. Escríbeles por WhatsApp; nunca envíes dinero a cuentas personales no verificadas.</p>
              )}
            </div>
          )}

          {needsChecks && (
            <div className="space-y-2">
              {compromisosDeMascota(pet).map(({ k, t }) => (
                <label key={k} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3 text-sm">
                  <input type="checkbox" checked={checks[k]} onChange={(e) => setChecks((c) => ({ ...c, [k]: e.target.checked }))} className="mt-0.5 h-5 w-5 accent-marca-600" />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          )}

          <label className="block">
            <span className="etiqueta">Tu WhatsApp (solo lo verá la fundación de {pet.name})</span>
            <input className="campo" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="300 123 4567" />
            {validacionCelular.error && <span className="mt-1 block text-xs text-rose-700">{validacionCelular.error}</span>}
            {validacionCelular.ayuda && <span className="mt-1 block text-xs text-slate-500">{validacionCelular.ayuda}</span>}
          </label>

          {/* Campo trampa anti-bots: invisible para personas. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} className="hidden" aria-hidden />

          <div className="space-y-1">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3 text-sm">
              <input
                type="checkbox"
                checked={adult}
                onChange={(e) => setAdult(e.target.checked)}
                aria-describedby="ayuda-menores"
                className="mt-0.5 h-5 w-5 accent-marca-600"
              />
              <span>{TEXTOS_ADOPTANTE.mayorDeEdad.casilla}</span>
            </label>
            <p id="ayuda-menores" className="px-1 text-xs text-slate-600">
              {TEXTOS_ADOPTANTE.mayorDeEdad.ayudaMenores}
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 p-3 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 accent-marca-600" />
            <span>
              {TEXTOS_ADOPTANTE.consentimiento.antesDelEnlace}
              <Link to="/privacidad" className="font-semibold underline">
                {TEXTOS_ADOPTANTE.consentimiento.enlace}
              </Link>
              {TEXTOS_ADOPTANTE.consentimiento.despuesDelEnlace}
            </span>
          </label>

          {!result?.ok ? (
            <button type="button" disabled={!canSubmit} onClick={() => void onSubmit()} className="boton-primario w-full">
              {sending ? "Enviando…" : checksOk ? "Enviar solicitud pre-validada" : "Confirma los compromisos para desbloquear"}
            </button>
          ) : (
            waLink && (
              <a href={waLink} target="_blank" rel="noopener noreferrer" className="boton-whatsapp w-full">
                <MessageCircle className="h-5 w-5" /> Avisar a la fundación por WhatsApp
              </a>
            )
          )}
          {result && <p className={`text-sm ${result.ok ? "text-marca-800" : "text-rose-800"}`}>{result.message}</p>}
        </section>
      )}
    </div>
  );
}

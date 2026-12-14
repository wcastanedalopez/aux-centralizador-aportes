/**
 * FICHA V2 (S6 · D3) en /mascota/:id. Maquetas FichaV4 y FichaMovilV4.
 * Todo sale de datos reales del animal (get_catalog) y del motor; lo que no existe se omite (no se inventa):
 *  - sin "Desparasitada", sin montos de apadrinamiento, sin logo ni enlace "Ver fundación", sin "Ver las N fotos" inventado.
 *  - "Por qué encajan" y "A tener en cuenta": textosParaAdoptante (nunca match.knockouts ni foundationMessage, nunca rojo).
 *  - Qué acciones quedan habilitadas sale de evaluarAccionesFicha (la MISMA lógica de la V1, DOM-02 incluido).
 * Con bandera de bienestar solo se ofrece "Apadrinar".
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { BRAND, CITY_INFO } from "@/config/brand";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import { evaluarAccionesFicha, intencionInicialMascota } from "@/lib/ficha-solicitud";
import type { MatchResult } from "@/lib/matching-engine";
import { ageLabel } from "@/lib/pet-labels";
import { textosParaAdoptante } from "@/lib/razones-adoptante";
import { shareOrDownloadCard } from "@/lib/share-card";
import type { AdopterProfile, ApplicationType, Pet } from "@/lib/types";
import AnilloAfinidad from "@/ui/v2/AnilloAfinidad";
import Button from "@/ui/v2/Button";
import CaminoACasa from "@/ui/v2/CaminoACasa";
import Card from "@/ui/v2/Card";
import Chip from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import ListenButton from "@/ui/v2/ListenButton";
import { ArrowLeft, ArrowRight, CheckCircle, HandHeart, HouseLine, Info, PaperPlaneTilt, SealCheck, Warning } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { useCromado } from "../publica/cromado";
import { CONTENEDOR } from "../publica/estilo";
import { ChipEstadoAnimal, FotoAnimal } from "./comunes";
import { etiquetaTamanoAnimal } from "./catalogo-logica";
import { filasSaludReales, rasgosFichaAnimal, seccionesFichaReales } from "./ficha-logica";
import { useMediaQuery } from "./media";

const ETIQUETA_ACCION: Record<ApplicationType, string> = {
  ADOPCION: "Postularme para adoptar",
  HOGAR_DE_PASO: "Ser su hogar de paso",
  APADRINAMIENTO: "Apadrinar",
};

const ANTES_DE_POSTULARTE = [
  "Si arriendas, ten el permiso por escrito.",
  "Que todas las personas de tu casa estén de acuerdo.",
  "Adoptar es gratis: nadie debe cobrarte.",
] as const;

function Seccion({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="flex scroll-mt-28 flex-col gap-4">
      <h2 id={`${id}-t`} className="m-0 font-display text-[26px] leading-tight font-bold tracking-[-0.8px] lg:text-[32px]">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

export default function FichaV2({ pet, profile, match, onPostular }: { pet: Pet; profile: AdopterProfile; match: MatchResult; onPostular: (tipo: ApplicationType) => void }) {
  const esMovil = useMediaQuery("(max-width: 1023px)");
  // La barra fija de postulación del celular reemplaza al menú inferior (sin doble barra).
  useCromado(esMovil ? "sin-menu-inferior" : "completo");

  const [compartir, setCompartir] = useState<string | null>(null);
  const textos = useMemo(() => textosParaAdoptante(match, profile), [match, profile]);
  const acciones = evaluarAccionesFicha(profile, match, intencionInicialMascota(pet.status), pet.name);
  const rasgos = rasgosFichaAnimal(pet);
  const salud = filasSaludReales(pet);
  const petUrl = `${window.location.origin}/mascota/${pet.id}`;
  const sexo = pet.sex === "HEMBRA" ? "Hembra" : "Macho";
  const resumen = `${pet.name} · ${sexo} · ${ageLabel(pet.ageMonths)} · ${etiquetaTamanoAnimal(pet.size, pet.sex)} · ${CITY_INFO[pet.city].label}`;

  const orden: ApplicationType[] = ["ADOPCION", "HOGAR_DE_PASO", "APADRINAMIENTO"];
  const visibles = orden.filter((t) => acciones.acciones[t].permitido);
  const inicial = intencionInicialMascota(pet.status);
  const principal = (acciones.acciones[inicial].habilitado ? inicial : visibles.find((t) => acciones.acciones[t].habilitado)) ?? "APADRINAMIENTO";

  const hayAtencion = textos.aTenerEnCuenta.length > 0 || textos.mensajesBanderas.length > 0;
  const lectura = [resumen, ...textos.fortalezas, ...textos.aTenerEnCuenta, ...textos.mensajesBanderas, pet.story].join(". ");

  const botonesAccion = (conPrincipalSolo = false) => (
    <div className="flex flex-col gap-2.5">
      {visibles
        .filter((t) => !conPrincipalSolo || t === principal)
        .map((t) => {
          const a = acciones.acciones[t];
          return (
            <Button
              key={t}
              variante={t === principal ? "principal" : t === "APADRINAMIENTO" ? "durazno" : "secundario"}
              tamano="grande"
              anchoCompleto
              disabled={!a.habilitado}
              onClick={() => onPostular(t)}
              iconoFinal={t === principal ? <Icono nombre={ArrowRight} tamano={20} /> : undefined}
              data-accion={t}
            >
              {ETIQUETA_ACCION[t]}
            </Button>
          );
        })}
      {acciones.mensajeAdopcionBloqueada && (
        <p className="m-0 rounded-[18px] bg-superficie p-3 text-sm leading-normal text-texto-2" data-prueba="adopcion-bloqueada">
          {acciones.mensajeAdopcionBloqueada}
        </p>
      )}
    </div>
  );

  return (
    <div className="pb-28 lg:pb-0">
      <CaminoACasa secciones={seccionesFichaReales()} minutos={4} />
      <div className={cn(CONTENEDOR, "pt-5 pb-8 lg:pt-8")}>
        <nav aria-label="Dónde estás" className="mb-4">
          <Link to="/catalogo" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-laguna-700 no-underline hover:text-laguna-hover">
            <Icono nombre={ArrowLeft} tamano={16} />
            Tus compatibles
          </Link>
          <span className="text-[15px] text-texto-3" aria-current="page">
            {" "}
            / {pet.name}
          </span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-14">
          <div className="flex min-w-0 flex-col gap-10 lg:gap-14">
            {/* Galería: solo fotos reales del animal (o la ilustración si no hay). */}
            <div className={cn("flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-[28px] lg:grid lg:overflow-visible", pet.photos.length > 1 ? "lg:grid-cols-3" : "lg:grid-cols-1")} aria-label={`Fotos de ${pet.name}`} role="group">
              {(pet.photos.length > 0 ? pet.photos.slice(0, 3) : [""]).map((_, i) => (
                <FotoAnimal
                  key={i}
                  pet={pet}
                  indice={i}
                  eager={i === 0}
                  className={cn("aspect-[4/3] flex-none snap-center overflow-hidden rounded-[28px] lg:w-auto", pet.photos.length > 1 ? "w-[86%]" : "w-full")}
                />
              ))}
            </div>

            <header className="flex flex-col gap-3 lg:hidden">
              <h1 className="m-0 font-display text-[36px] leading-none font-bold tracking-[-1.3px]">{pet.name}</h1>
              <p className="m-0 text-[15px] text-texto-2">
                {sexo} · {ageLabel(pet.ageMonths)} · {etiquetaTamanoAnimal(pet.size, pet.sex)} · {CITY_INFO[pet.city].label}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <AnilloAfinidad valor={match.score} tamano={44} />
                <ChipEstadoAnimal status={pet.status} />
              </div>
            </header>

            <Seccion id="sec-porque" titulo="Por qué encajan">
              <div>
                <ListenButton texto={lectura} />
              </div>
              <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
                {rasgos.map((r) => (
                  <li key={r.dimension}>
                    <Card como="div" radio={22} className="flex h-full flex-col gap-1 p-4">
                      <span className="text-sm font-semibold text-texto-2">{r.titulo}</span>
                      <b className="font-display text-xl">{r.nivel}/5</b>
                      <span className="text-[15px] leading-snug text-texto-2">{r.descripcion}</span>
                    </Card>
                  </li>
                ))}
              </ul>
              {textos.fortalezas.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {textos.fortalezas.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-[16px] leading-snug">
                      <span className="mt-0.5 flex-none text-laguna-700">
                        <Icono nombre={CheckCircle} tamano={20} />
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>
              )}
              {hayAtencion && (
                <div className="flex flex-col gap-2 rounded-[22px] bg-durazno-50 p-5" data-prueba="a-tener-en-cuenta">
                  <b className="flex items-center gap-2 font-display text-lg">
                    <Icono nombre={Info} tamano={20} />A tener en cuenta
                  </b>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-normal">
                    {[...textos.aTenerEnCuenta, ...textos.mensajesBanderas].map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Seccion>

            <Seccion id="sec-historia" titulo="Su historia">
              <p className="m-0 max-w-[68ch] text-[17px] leading-relaxed">{pet.story}</p>
              <p className="m-0 rounded-[18px] bg-superficie p-4 text-[15px] leading-normal text-texto-2">{CITY_INFO[pet.city].context}</p>
              <div className="flex flex-col items-start gap-2">
                <Button
                  variante="secundario"
                  onClick={() =>
                    shareOrDownloadCard(pet, petUrl)
                      .then((r) => setCompartir(r === "compartida" ? "¡Compartida!" : "Imagen descargada: súbela a tu estado de WhatsApp."))
                      .catch(() => setCompartir("No se pudo generar la tarjeta en este celular."))
                  }
                  icono={<Icono nombre={PaperPlaneTilt} tamano={18} />}
                >
                  Tarjeta para estados de WhatsApp
                </Button>
                {compartir && (
                  <p role="status" className="m-0 text-sm text-texto-2">
                    {compartir}
                  </p>
                )}
              </div>
            </Seccion>

            <Seccion id="sec-salud" titulo="Salud">
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {salud.map((s) => (
                  <li key={s.id} className="flex items-start gap-3 text-[16px]">
                    <span className={cn("mt-0.5 flex-none", s.tono === "ambar" ? "text-ambar-700" : s.tono === "salvia" ? "text-salvia-700" : "text-laguna-700")}>
                      <Icono nombre={s.tono === "ambar" ? Warning : s.tono === "salvia" ? CheckCircle : Info} tamano={20} />
                    </span>
                    <span className={s.tono === "ambar" ? "rounded-[10px] bg-ambar-50 px-2 text-ambar-700" : ""}>{s.titulo}</span>
                  </li>
                ))}
              </ul>
            </Seccion>

            <Seccion id="sec-apadrinar" titulo="Apadrinar">
              <Card como="div" radio={24} className="flex flex-col gap-3 p-5">
                <p className="m-0 flex items-center gap-2 font-display text-lg font-bold">
                  <Icono nombre={HandHeart} duo acento="durazno-100" tamano={24} />
                  Apadrinar a {pet.name}
                </p>
                {pet.orgVerified && pet.donationChannel ? (
                  <p className="m-0 text-[15px] leading-normal text-texto-2">
                    Canal oficial verificado: <strong className="text-tinta">{pet.donationChannel}</strong>. {BRAND.name} no recibe dinero: aporta directo y pide el soporte del gasto (factura veterinaria) por
                    WhatsApp.
                  </p>
                ) : (
                  <p className="m-0 text-[15px] leading-normal text-texto-2">
                    Esta organización aún no tiene canal de aportes verificado. Escríbeles por WhatsApp; nunca envíes dinero a cuentas personales no verificadas.
                  </p>
                )}
                <div>
                  <Button variante="durazno" onClick={() => onPostular("APADRINAMIENTO")} iconoFinal={<Icono nombre={ArrowRight} tamano={18} />}>
                    Apadrinar
                  </Button>
                </div>
              </Card>
            </Seccion>

            <Seccion id="sec-fundacion" titulo="Su fundación">
              <Card como="div" radio={24} className="flex flex-wrap items-center gap-3 p-5">
                <span className="flex size-12 flex-none items-center justify-center rounded-2xl bg-laguna-50 text-laguna-700">
                  <Icono nombre={HouseLine} duo acento="laguna-100" tamano={26} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <b className="font-display text-lg">{pet.orgName}</b>
                  {pet.orgVerified && (
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-salvia-700">
                      <Icono nombre={SealCheck} tamano={16} />
                      Verificada · {CITY_INFO[pet.city].label}
                    </span>
                  )}
                </div>
              </Card>
            </Seccion>
          </div>

          {/* Columna lateral (escritorio): afinidad y acciones. En celular, las acciones van en la barra fija. */}
          <aside className="flex flex-col gap-5 lg:sticky lg:top-28" aria-label={`Postularme con ${pet.name}`}>
            <Card como="div" radio={28} className="hidden flex-col gap-4 p-6 lg:flex">
              <h1 className="m-0 font-display text-[34px] leading-none font-bold tracking-[-1.2px]">{pet.name}</h1>
              <p className="m-0 text-[15px] text-texto-2">
                {sexo} · {ageLabel(pet.ageMonths)} · {etiquetaTamanoAnimal(pet.size, pet.sex)} · {CITY_INFO[pet.city].label}
              </p>
              <ChipEstadoAnimal status={pet.status} className="self-start" />
              <div className="flex items-center gap-3">
                <AnilloAfinidad valor={match.score} tamano={64} grosor={4.5} />
                <b className="font-display text-lg">De afinidad contigo</b>
              </div>
              {textos.fortalezas.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {textos.fortalezas.slice(0, 3).map((f) => (
                    <Chip key={f} tono="laguna">
                      {f}
                    </Chip>
                  ))}
                </div>
              )}
              {acciones.soloApadrinar && (
                <div className="rounded-[18px] bg-laguna-50 p-4 text-[15px] leading-normal text-laguna-900" data-prueba="solo-apadrinar">
                  <p className="m-0 flex items-center gap-2 font-semibold">
                    <Icono nombre={HandHeart} tamano={18} />
                    {TEXTOS_ADOPTANTE.soloApadrinar.titulo}
                  </p>
                  <p className="m-0 mt-1">{TEXTOS_ADOPTANTE.soloApadrinar.detalle.replace("{nombre}", pet.name)}</p>
                </div>
              )}
              {botonesAccion()}
            </Card>

            {/* Celular: el mismo aviso y las acciones secundarias dentro de la página. */}
            <div className="flex flex-col gap-4 lg:hidden">
              {acciones.soloApadrinar && (
                <div className="rounded-[22px] bg-laguna-50 p-4 text-[15px] leading-normal text-laguna-900" data-prueba="solo-apadrinar">
                  <p className="m-0 flex items-center gap-2 font-semibold">
                    <Icono nombre={HandHeart} tamano={18} />
                    {TEXTOS_ADOPTANTE.soloApadrinar.titulo}
                  </p>
                  <p className="m-0 mt-1">{TEXTOS_ADOPTANTE.soloApadrinar.detalle.replace("{nombre}", pet.name)}</p>
                </div>
              )}
              {visibles.filter((t) => t !== principal).length > 0 && (
                <div className="flex flex-col gap-2.5">
                  {visibles
                    .filter((t) => t !== principal)
                    .map((t) => (
                      <Button key={t} variante={t === "APADRINAMIENTO" ? "durazno" : "secundario"} tamano="grande" anchoCompleto disabled={!acciones.acciones[t].habilitado} onClick={() => onPostular(t)} data-accion={t}>
                        {ETIQUETA_ACCION[t]}
                      </Button>
                    ))}
                </div>
              )}
              {acciones.mensajeAdopcionBloqueada && (
                <p className="m-0 rounded-[18px] bg-superficie p-3 text-sm leading-normal text-texto-2" data-prueba="adopcion-bloqueada">
                  {acciones.mensajeAdopcionBloqueada}
                </p>
              )}
            </div>

            {!acciones.soloApadrinar && (
              <Card como="div" radio={24} className="flex flex-col gap-2.5 p-5">
                <b className="font-display text-lg">Antes de postularte</b>
                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-normal text-texto-2">
                  {ANTES_DE_POSTULARTE.map((t) => (
                    <li key={t} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex-none text-laguna-700">
                        <Icono nombre={CheckCircle} tamano={18} />
                      </span>
                      {t}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </aside>
        </div>
      </div>

      {/* Barra fija de acciones del celular (FichaMovilV4): reemplaza al menú inferior. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-vidrio px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] backdrop-blur-[20px] lg:hidden" data-prueba="barra-postular">
        <div className="flex items-center gap-3">
          <AnilloAfinidad valor={match.score} tamano={48} />
          <div className="flex-1">
            <Button
              variante={principal === "APADRINAMIENTO" ? "durazno" : "principal"}
              tamano="grande"
              anchoCompleto
              disabled={!acciones.acciones[principal].habilitado}
              onClick={() => onPostular(principal)}
              data-accion={principal}
            >
              {ETIQUETA_ACCION[principal]}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

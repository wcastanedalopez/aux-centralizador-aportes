/**
 * CATÁLOGO V2 (S6 · D3) en /catalogo y /catalogo?modo=apadrinar. Maquetas CatalogoV4 y CatalogoMovilV4.
 * - Envuelto en RequiereTest (guarda del test de S2, sin cambios): sin test no se pinta ningún animal.
 * - Solo animales de la ciudad activa, de mayor a menor afinidad (catalogo-logica.ts). Datos de fetchCatalog() (get_catalog).
 * - Razones reales del motor para el adoptante (textosParaAdoptante); nunca un foundationMessage ni un knockout.
 * - El anillo de afinidad es siempre laguna: nada de rojo hacia el adoptante.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useApp } from "@/app/AppContext";
import CitySelector from "@/components/CitySelector";
import RequiereTest from "@/components/RequiereTest";
import { CITY_INFO, otherCity } from "@/config/brand";
import { ageLabel } from "@/lib/pet-labels";
import { fetchCatalog } from "@/lib/supabase-service";
import type { AdopterProfile, Pet } from "@/lib/types";
import AnilloAfinidad from "@/ui/v2/AnilloAfinidad";
import Button from "@/ui/v2/Button";
import Card from "@/ui/v2/Card";
import Chip, { ChipFiltro } from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import Skeleton from "@/ui/v2/Skeleton";
import { ArrowRight, CaretRight, CloudArrowUp, SealCheck, SortDescending, Sparkle } from "@/ui/v2/iconos/phosphor";
import { FichaPerrito } from "@/ui/v2/marca/Marca";
import { cn } from "@/ui/v2/cn";
import { CLASES_CIUDAD } from "../publica/clases-ciudad";
import { ANTETITULO, CONTENEDOR } from "../publica/estilo";
import { AvisoPerfilGuardadoV2, ChipEstadoAnimal, FotoAnimal } from "./comunes";
import {
  etiquetaTamanoAnimal,
  evaluarCatalogoV2,
  FILTROS_INICIALES_CATALOGO,
  type FiltrosCatalogoV2,
  type ItemCatalogoV2,
} from "./catalogo-logica";
import { ideasDelHogar } from "./test-logica";

const SELECT =
  "h-11 min-w-0 cursor-pointer rounded-[14px] border-0 bg-blanco px-3 font-texto text-[15px] font-semibold text-tinta shadow-[inset_0_0_0_1px_var(--color-linea)]";

function TarjetaAnimal({ item }: { item: ItemCatalogoV2 }) {
  const { pet, match, razones } = item;
  const sexo = pet.sex === "HEMBRA" ? "Hembra" : "Macho";
  return (
    <li className="list-none">
      <Card como="article" interactiva className="relative overflow-hidden" data-prueba="tarjeta-animal" data-pet={pet.id}>
        <FotoAnimal pet={pet} className="aspect-[4/5] w-full" />
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full bg-vidrio py-1 pr-3 pl-1 shadow-sombra-1 backdrop-blur-[12px]">
          <AnilloAfinidad valor={match.score} tamano={38} grosor={3.5} />
          <span className="text-[13px] font-semibold text-tinta">afinidad</span>
        </div>
        {pet.source === "PENDIENTE_LOCAL" && (
          <Chip tono="ambar" icono={<Icono nombre={CloudArrowUp} tamano={14} />} className="absolute top-3 right-3">
            Pendiente de subir
          </Chip>
        )}
        <div className="flex flex-col gap-2.5 p-4">
          <h2 className="m-0 font-display text-2xl leading-tight font-bold tracking-[-0.6px]">
            <Link to={`/mascota/${pet.id}`} className="text-tinta no-underline after:absolute after:inset-0 after:content-[''] hover:text-laguna-hover">
              {pet.name}
              <span className="sr-only"> · {pet.species === "PERRO" ? "perro" : "gato"}, {match.score} % de afinidad</span>
            </Link>
          </h2>
          <p className="m-0 text-[15px] text-texto-2">
            {sexo} · {ageLabel(pet.ageMonths)} · {etiquetaTamanoAnimal(pet.size, pet.sex)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <ChipEstadoAnimal status={pet.status} />
            {razones.map((r) => (
              <Chip key={r} tono="laguna">
                {r}
              </Chip>
            ))}
          </div>
          {pet.orgVerified && (
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-salvia-700">
              <Icono nombre={SealCheck} tamano={16} />
              Fundación verificada
            </span>
          )}
        </div>
      </Card>
    </li>
  );
}

function ContenidoCatalogo({ profile }: { profile: AdopterProfile }) {
  const { city, setCity } = useApp();
  const [params, setParams] = useSearchParams();
  const [filtros, setFiltros] = useState<FiltrosCatalogoV2>(FILTROS_INICIALES_CATALOGO);
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [copiaSinConexion, setCopiaSinConexion] = useState(false);
  const modo = params.get("modo") === "apadrinar" ? "apadrinar" : "adoptar";
  const f: FiltrosCatalogoV2 = { ...filtros, modo };

  useEffect(() => {
    let vivo = true;
    fetchCatalog().then((r) => {
      if (!vivo) return;
      setPets(r.pets);
      setCopiaSinConexion(r.offlineCopy);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const evaluado = useMemo(() => (pets && city ? evaluarCatalogoV2(pets, city, profile, f) : null), [pets, city, profile, f.modo, f.especie, f.tamano, f.edad, f.soloHogarDePaso]); // eslint-disable-line react-hooks/exhaustive-deps -- f se arma desde estas mismas claves

  if (!city) {
    return (
      <div className={cn(CONTENEDOR, "pt-8 pb-16")}>
        <div className="max-w-[560px]">
          <CitySelector value={city} onChange={setCity} label="Primero, tu ciudad" v2={CLASES_CIUDAD} />
        </div>
      </div>
    );
  }

  const cambiar = (patch: Partial<FiltrosCatalogoV2>) => setFiltros((x) => ({ ...x, ...patch }));
  const perfilTexto = ideasDelHogar(profile);
  const otra = otherCity(city);

  return (
    <div className={cn(CONTENEDOR, "flex flex-col gap-5 pt-7 pb-8 lg:gap-7 lg:pt-12")}>
      <header className="flex flex-col gap-3">
        <span className={cn(ANTETITULO, "flex items-center gap-2")}>
          <Icono nombre={Sparkle} duo acento="durazno-100" tamano={20} />
          Catálogo abierto con tu test
        </span>
        <h1 className="m-0 font-display text-[36px] leading-[1.02] font-bold tracking-[-1.3px] lg:text-[56px] lg:tracking-[-2.2px]">Tus compatibles en {CITY_INFO[city].label}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] text-texto-2">
          <span className="font-semibold text-tinta">Tu perfil:</span>
          {perfilTexto.map((i) => (
            <Chip key={i.dimension} tono="neutro">
              {i.texto}
            </Chip>
          ))}
          <Link to="/test" className="flex min-h-11 items-center font-semibold text-laguna-700 underline">
            Repetir el test
          </Link>
        </div>
      </header>

      <AvisoPerfilGuardadoV2 />

      {copiaSinConexion && (
        <p role="status" className="m-0 rounded-[18px] bg-ambar-50 p-3 text-[15px] font-semibold text-ambar-700">
          Sin conexión: estás viendo la última copia guardada del catálogo.
        </p>
      )}

      <div role="toolbar" aria-label="Filtros del catálogo" className="flex flex-wrap items-center gap-2">
        <ChipFiltro activo={modo === "adoptar"} onClick={() => setParams({})}>
          Adoptar
        </ChipFiltro>
        <ChipFiltro activo={modo === "apadrinar"} onClick={() => setParams({ modo: "apadrinar" })}>
          Apadrinar u hogar de paso
        </ChipFiltro>
        <span aria-hidden="true" className="mx-1 hidden h-7 w-px bg-linea sm:block" />
        {(["TODOS", "PERRO", "GATO"] as const).map((e) => (
          <ChipFiltro key={e} activo={f.especie === e} onClick={() => cambiar({ especie: e })}>
            {e === "TODOS" ? "Todos" : e === "PERRO" ? "Perros" : "Gatos"}
          </ChipFiltro>
        ))}
        <label className="flex items-center gap-2">
          <span className="sr-only">Tamaño</span>
          <select className={SELECT} value={f.tamano} onChange={(e) => cambiar({ tamano: e.target.value as FiltrosCatalogoV2["tamano"] })}>
            <option value="TODOS">Tamaño</option>
            <option value="PEQUENO">Pequeño</option>
            <option value="MEDIANO">Mediano</option>
            <option value="GRANDE">Grande</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="sr-only">Edad</span>
          <select className={SELECT} value={f.edad} onChange={(e) => cambiar({ edad: e.target.value as FiltrosCatalogoV2["edad"] })}>
            <option value="TODOS">Edad</option>
            <option value="CACHORRO">Cachorro</option>
            <option value="ADULTO">Adulto</option>
            <option value="SENIOR">Senior</option>
          </select>
        </label>
        <ChipFiltro activo={f.soloHogarDePaso} onClick={() => cambiar({ soloHogarDePaso: !f.soloHogarDePaso })}>
          Hogar de paso
        </ChipFiltro>
        <span className="ml-auto flex items-center gap-3 text-[15px] text-texto-2">
          <span role="status" data-prueba="conteo-compatibles">
            {evaluado ? `${evaluado.items.length} ${evaluado.items.length === 1 ? "compatible" : "compatibles"}` : ""}
          </span>
          <span className="hidden items-center gap-1.5 font-semibold text-tinta sm:flex">
            <Icono nombre={SortDescending} tamano={18} />
            Mayor afinidad
          </span>
        </span>
      </div>

      {evaluado === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          <Skeleton />
          <Skeleton className="hidden sm:flex" />
          <Skeleton className="hidden lg:flex" />
        </div>
      ) : evaluado.items.length === 0 ? (
        <Card radio={28} className="p-6 text-center text-[15px] text-texto-2">
          No hay animales con este filtro en {CITY_INFO[city].label} por ahora.
        </Card>
      ) : (
        <ul data-prueba="lista-animales" className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {evaluado.items.map((it) => (
            <TarjetaAnimal key={it.pet.id} item={it} />
          ))}
        </ul>
      )}

      {evaluado !== null && evaluado.cantidadPuenteOtraCiudad > 0 && (
        <Card radio={28} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between" data-prueba="puente-ciudad">
          <p className="m-0 text-[15px] font-semibold">Puente: apadrina a distancia en {CITY_INFO[otra].label}</p>
          <Button variante="secundario" onClick={() => setCity(otra)} iconoFinal={<Icono nombre={CaretRight} tamano={16} />}>
            {CITY_INFO[otra].label}
          </Button>
        </Card>
      )}

      <section className="flex flex-col gap-4 rounded-[28px] bg-laguna-900 p-6 text-laguna-100 lg:flex-row lg:items-center lg:gap-8 lg:p-8">
        <span aria-hidden="true" className="flex-none">
          <FichaPerrito tamano={64} estado="curioso" />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 className="m-0 font-display text-xl font-bold text-blanco">¿Por qué estos y en este orden?</h2>
          <p className="m-0 text-[15px] leading-normal">Ordenamos por afinidad con tu hogar: tu ritmo, tu casa, tu tiempo y tu presupuesto. Nunca por la foto.</p>
          <span className="flex items-center gap-1.5 text-sm font-semibold text-laguna-900-acento">
            <Icono nombre={ArrowRight} tamano={14} />
            Basado en tus 7 respuestas
          </span>
        </div>
      </section>

      <p className="m-0 rounded-[18px] bg-superficie p-4 text-[15px] leading-normal text-texto-2">
        <b className="text-tinta">Solo ves animales de tu ciudad.</b> Así la fundación puede conocerte y acompañarte de cerca. Si te mudas, cambia la ciudad arriba.
      </p>
    </div>
  );
}

function CatalogoConPerfil() {
  const { profile } = useApp();
  return profile ? <ContenidoCatalogo profile={profile} /> : null;
}

export default function CatalogoV2() {
  return (
    <RequiereTest>
      <CatalogoConPerfil />
    </RequiereTest>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { HandHeart, Sparkles } from "lucide-react";
import { CITY_INFO, otherCity } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import AvisoPerfilGuardado from "@/components/AvisoPerfilGuardado";
import CitySelector from "@/components/CitySelector";
import PetCard from "@/components/PetCard";
import { matchPetWithProfile, type MatchResult } from "@/lib/matching-engine";
import { fetchCatalog } from "@/lib/supabase-service";
import type { Pet } from "@/lib/types";

type SpeciesFilter = "TODOS" | "PERRO" | "GATO";
type Mode = "adoptar" | "apadrinar";

const URGENCY: Record<Pet["status"], number> = {
  URGENTE_HOGAR_PASO: 0,
  EN_RECUPERACION_APADRINABLE: 1,
  DISPONIBLE_ADOPCION: 2,
  EN_PROCESO: 3,
  ADOPTADO: 4,
};

export default function Catalogo() {
  const { city, setCity, profile } = useApp();
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get("modo") === "apadrinar" ? "apadrinar" : "adoptar";
  const [species, setSpecies] = useState<SpeciesFilter>("TODOS");
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [offlineCopy, setOfflineCopy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchCatalog().then((r) => {
      if (!alive) return;
      setPets(r.pets);
      setOfflineCopy(r.offlineCopy);
    });
    return () => {
      alive = false;
    };
  }, []);

  const evaluated = useMemo(() => {
    if (!pets || !city) return { local: [], bridge: [] as Array<{ pet: Pet; match: MatchResult | null }> };
    const withMatch = pets
      .filter((p) => p.status !== "ADOPTADO")
      .filter((p) => species === "TODOS" || p.species === species)
      .filter((p) => (mode === "adoptar" ? p.status === "DISPONIBLE_ADOPCION" || p.status === "URGENTE_HOGAR_PASO" : p.status !== "DISPONIBLE_ADOPCION"))
      .map((pet) => ({ pet, match: profile ? matchPetWithProfile(pet, profile) : null }));
    const sorter = (a: { pet: Pet; match: MatchResult | null }, b: { pet: Pet; match: MatchResult | null }) =>
      a.match && b.match ? b.match.score - a.match.score : URGENCY[a.pet.status] - URGENCY[b.pet.status];
    return {
      local: withMatch.filter((x) => x.pet.city === city).sort(sorter),
      bridge: withMatch
        .filter((x) => x.pet.city !== city && x.pet.acceptsRemoteSponsorship && x.pet.status !== "DISPONIBLE_ADOPCION")
        .sort(sorter),
    };
  }, [pets, city, species, mode, profile]);

  if (!city) {
    return (
      <div className="tarjeta mx-auto max-w-lg p-6">
        <h1 className="mb-4 text-xl font-extrabold">Primero, tu ciudad</h1>
        <CitySelector value={city} onChange={setCity} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Rescatados en {CITY_INFO[city].chip}</h1>
          <p className="text-sm text-slate-600">
            {profile ? "Ordenados por compatibilidad con tu hogar, no por apariencia." : "Ordenados por urgencia. Haz el test para ver tu % de compatibilidad."}
          </p>
        </div>
        <CitySelector value={city} onChange={setCity} label="Ciudad" compact />
      </div>

      <AvisoPerfilGuardado />

      {!profile && (
        <Link to="/test" className="flex items-center justify-between gap-3 rounded-2xl bg-marca-600 p-4 text-white">
          <span className="text-sm font-bold">Haz el test de 2 minutos y ve tu % de compatibilidad con cada animal</span>
          <Sparkles className="h-5 w-5 shrink-0" />
        </Link>
      )}

      {offlineCopy && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sin conexión: estás viendo la última copia guardada del catálogo.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {(["adoptar", "apadrinar"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setParams(m === "apadrinar" ? { modo: "apadrinar" } : {})}
            className={`pildora ${mode === m ? "border-marca-600 bg-marca-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
          >
            {m === "adoptar" ? "🏡 Adoptar" : "💛 Apadrinar u hogar de paso"}
          </button>
        ))}
        <span className="mx-1 w-px bg-slate-200" aria-hidden />
        {(["TODOS", "PERRO", "GATO"] as SpeciesFilter[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpecies(s)}
            className={`pildora ${species === s ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
          >
            {s === "TODOS" ? "Perros y gatos" : s === "PERRO" ? "🐕 Perros" : "🐈 Gatos"}
          </button>
        ))}
      </div>

      {pets === null ? (
        <p className="py-10 text-center text-sm text-slate-500">Cargando rescatados…</p>
      ) : evaluated.local.length === 0 ? (
        <p className="tarjeta p-6 text-center text-sm text-slate-600">No hay animales con este filtro en {CITY_INFO[city].label} por ahora.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {evaluated.local.map(({ pet, match }) => (
            <PetCard key={pet.id} pet={pet} match={match} />
          ))}
        </div>
      )}

      {evaluated.bridge.length > 0 && (
        <section className="space-y-3 pt-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <HandHeart className="h-5 w-5 text-marca-600" /> Puente: apadrina a distancia en {CITY_INFO[otherCity(city)].chip}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {evaluated.bridge.map(({ pet, match }) => (
              <PetCard key={pet.id} pet={pet} match={match} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

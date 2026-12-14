import { Link } from "react-router";
import { CircleCheck, CloudUpload, MapPin, ShieldCheck, TriangleAlert } from "lucide-react";
import { CITY_INFO } from "@/config/brand";
import type { MatchResult } from "@/lib/matching-engine";
import { pistaParaAdoptante } from "@/lib/razones-adoptante";
import { ageLabel, STATUS_CHIP } from "@/lib/pet-labels";
import type { Pet } from "@/lib/types";

/** Insignia de compatibilidad para el ADOPTANTE: nunca roja ni rosa en ningún nivel (S4 · D-021). */
export function MatchBadge({ match }: { match: MatchResult }) {
  const cls =
    match.status === "FILTRO_VERDE" ? "bg-marca-600 text-white" : match.status === "FILTRO_AMARILLO" ? "bg-amber-400 text-slate-950" : "bg-white text-slate-800 ring-1 ring-slate-300";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold shadow ${cls}`}>{match.score}% compatible</span>;
}

export default function PetCard({ pet, match }: { pet: Pet; match: MatchResult | null }) {
  // S4 · D-021: la pista no muestra bloqueos ni alertas de banderas (textos para la fundación).
  const pista = match ? pistaParaAdoptante(match) : null;
  const hint = pista?.texto ?? null;
  const hintIsAlert = pista?.tipo === "aviso";
  return (
    <article className="tarjeta overflow-hidden">
      <Link to={`/mascota/${pet.id}`} className="block">
        <div
          className="relative aspect-[4/3] bg-slate-100 bg-cover bg-center"
          style={pet.lqip ? { backgroundImage: `url("${pet.lqip}")` } : undefined}
        >
          <img src={pet.photos[0]} alt={`Foto de ${pet.name}`} loading="lazy" decoding="async" crossOrigin="anonymous" className="h-full w-full object-cover" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {match && <MatchBadge match={match} />}
            {pet.source === "PENDIENTE_LOCAL" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-950">
                <CloudUpload className="h-3.5 w-3.5" /> Pendiente de subir
              </span>
            )}
          </div>
          <span className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_CHIP[pet.status].cls}`}>{STATUS_CHIP[pet.status].label}</span>
        </div>
        <div className="space-y-2 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-extrabold">{pet.name}</h3>
            <span className="text-xs font-semibold text-slate-500">
              {pet.species === "PERRO" ? "Perro" : "Gato"} · {ageLabel(pet.ageMonths)}
            </span>
          </div>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5" /> {CITY_INFO[pet.city].chip}
            {pet.orgVerified && (
              <span className="ml-1 inline-flex items-center gap-0.5 font-semibold text-marca-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Verificada
              </span>
            )}
          </p>
          {hint && (
            <p className={`flex items-start gap-1.5 text-xs ${hintIsAlert ? "text-amber-800" : "text-marca-800"}`}>
              {hintIsAlert ? <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <span className="line-clamp-2">{hint}</span>
            </p>
          )}
        </div>
      </Link>
    </article>
  );
}

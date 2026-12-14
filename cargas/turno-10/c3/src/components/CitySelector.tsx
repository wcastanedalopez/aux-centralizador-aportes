/**
 * SELECTOR BINARIO DE CIUDAD · un solo toque, sin menús desplegables.
 * Reemplaza los <select> de municipios del prototipo anterior.
 */
import { CITIES, CITY_INFO, type City } from "@/config/brand";

/** Clases de la interfaz V2 (S5 · D2): las pasa src/app/v2 con sus tokens; sin ellas, la V1 queda igual. */
export interface ClasesCiudadV2 {
  leyenda: string;
  grupo: string;
  opcion: string;
  activa: string;
  inactiva: string;
  nombre: string;
  detalle: string;
}

interface Props {
  value: City | null;
  onChange: (city: City) => void;
  label?: string;
  compact?: boolean;
  v2?: ClasesCiudadV2;
}

export default function CitySelector({ value, onChange, label = "¿En qué ciudad estás?", compact = false, v2 }: Props) {
  if (v2) {
    return (
      <fieldset>
        <legend className={v2.leyenda}>{label}</legend>
        <div role="radiogroup" className={v2.grupo}>
          {CITIES.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={value === c} onClick={() => onChange(c)} className={`${v2.opcion} ${value === c ? v2.activa : v2.inactiva}`}>
              <span className={v2.nombre}>{CITY_INFO[c].label}</span>
              <span className={v2.detalle}>{CITY_INFO[c].department}</span>
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <fieldset>
      <legend className="etiqueta mb-2">{label}</legend>
      <div role="radiogroup" className="grid grid-cols-2 gap-2.5">
        {CITIES.map((c) => {
          const active = value === c;
          const info = CITY_INFO[c];
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(c)}
              className={`rounded-2xl border-2 text-left transition ${compact ? "px-3 py-2.5" : "px-4 py-4"} ${
                active ? "border-marca-600 bg-marca-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <span className={`block font-extrabold ${compact ? "text-sm" : "text-base"} text-slate-900`}>{info.chip}</span>
              {!compact && <span className="mt-0.5 block text-xs text-slate-500">{c === "Riohacha" ? "Nodo Caribe" : "Nodo Eje Cafetero"}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

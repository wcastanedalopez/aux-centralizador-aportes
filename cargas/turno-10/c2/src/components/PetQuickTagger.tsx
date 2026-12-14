/**
 * CREADOR DE EXPEDIENTE EN 45 SEGUNDOS (Tap-UI, funciona sin señal).
 *
 * Flujo Local-First: al guardar, el expediente y sus fotos comprimidas entran
 * a la bóveda IndexedDB del celular y se suben solos cuando hay señal.
 * La ciudad NO se escoge aquí: es la de la organización (evita errores).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CircleCheck, CloudUpload, LoaderCircle, Sparkles, Trash2 } from "lucide-react";
import { CITY_INFO } from "@/config/brand";
import { ARCHETYPES, PET_DIMENSION_COPY, QUICK_TAGS } from "@/data/quick-tags";
import { newId } from "@/lib/ids";
import { compressPhotosSequentially, type CompressedPhoto } from "@/lib/image-compressor";
import { readJSON, removeKey, writeJSON } from "@/lib/safe-storage";
import { savePetToOutbox, type PetDraft } from "@/lib/supabase-service";
import { DIMENSIONS, type OrganizationOption, type PetSize, type PetStatus, type Sex, type Species, type Vector5D } from "@/lib/types";

const MAX_PHOTOS = 3;
const DRAFT_KEY = "borrador-expediente-v1";

const AGE_STAGES = [
  { label: "Cachorro", months: 4 },
  { label: "Joven (1-2 a)", months: 18 },
  { label: "Adulto (3-6 a)", months: 48 },
  { label: "Senior (7+ a)", months: 96 },
];

const STATUSES: Array<{ id: PetStatus; label: string }> = [
  { id: "DISPONIBLE_ADOPCION", label: "🏡 Listo para adopción" },
  { id: "EN_RECUPERACION_APADRINABLE", label: "🩺 En recuperación: busca padrinos" },
  { id: "URGENTE_HOGAR_PASO", label: "🛟 Urgente: hogar de paso" },
];

interface TextDraft {
  name: string;
  species: Species;
  sex: Sex;
  size: PetSize;
  ageMonths: number;
  status: PetStatus;
  isSterilized: boolean;
  isVaccinated: boolean;
  tags: string[];
  vector: Vector5D;
  customStory: string;
  orgId: string;
}

const EMPTY: TextDraft = {
  name: "",
  species: "PERRO",
  sex: "HEMBRA",
  size: "MEDIANO",
  ageMonths: 18,
  status: "DISPONIBLE_ADOPCION",
  isSterilized: true,
  isVaccinated: true,
  tags: [],
  vector: { E: 3, S: 3, T: 2, F: 2, C: 3 },
  customStory: "",
  orgId: "",
};

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl border-2 px-2 py-2.5 text-sm font-bold ${active ? "border-marca-600 bg-marca-50 text-marca-900" : "border-slate-200 bg-white text-slate-700"}`}
    >
      {children}
    </button>
  );
}

interface Props {
  organizations: OrganizationOption[];
  fixedOrgId: string | null;
  onSaved: () => void;
}

export default function PetQuickTagger({ organizations, fixedOrgId, onSaved }: Props) {
  const [d, setD] = useState<TextDraft>(() => ({ ...EMPTY, ...readJSON<Partial<TextDraft>>(DRAFT_KEY, {}) }));
  const [photos, setPhotos] = useState<Array<CompressedPhoto & { preview: string }>>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedName, setSavedName] = useState<string | null>(null);

  const orgId = fixedOrgId ?? d.orgId ?? "";
  const org = organizations.find((o) => o.id === orgId) ?? null;

  useEffect(() => {
    writeJSON(DRAFT_KEY, d);
  }, [d]);

  // Libera la memoria de las vistas previas SOLO al salir de la pantalla
  // (si se hiciera en cada cambio, se romperían las fotos que siguen visibles).
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const set = <K extends keyof TextDraft>(k: K, v: TextDraft[K]) => setD((prev) => ({ ...prev, [k]: v }));

  const toggleTag = (id: string) => {
    setD((prev) => {
      const active = prev.tags.includes(id);
      const tags = active ? prev.tags.filter((t) => t !== id) : [...prev.tags, id];
      const tag = QUICK_TAGS.find((t) => t.id === id);
      const vector = !active && tag?.sets ? { ...prev.vector, ...tag.sets } : prev.vector;
      return { ...prev, tags, vector };
    });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const slots = MAX_PHOTOS - photos.length;
    const list = Array.from(files).slice(0, slots);
    setErrors([]);
    setProgress(`Comprimiendo 0 de ${list.length}…`);
    const { ok, errors: errs } = await compressPhotosSequentially(list, (done, total) => setProgress(`Comprimiendo ${done} de ${total}…`));
    setPhotos((prev) => [...prev, ...ok.map((p) => ({ ...p, preview: URL.createObjectURL(p.blob) }))]);
    setErrors(errs);
    setProgress(null);
  };

  const removePhoto = (i: number) => {
    setPhotos((prev) => {
      const target = prev[i];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, idx) => idx !== i);
    });
  };

  const healthTags = QUICK_TAGS.filter((t) => d.tags.includes(t.id) && t.category === "salud").map((t) => t.label);
  const requiresYard = QUICK_TAGS.some((t) => d.tags.includes(t.id) && t.requiresYard);

  const autoStory = useMemo(() => {
    const name = d.name.trim() || (d.species === "PERRO" ? "Este peludo" : "Esta michi");
    const stage = d.ageMonths <= 6 ? "cachorro" : d.ageMonths <= 24 ? "joven" : d.ageMonths <= 72 ? "adulto" : "senior";
    const traits = QUICK_TAGS.filter((t) => d.tags.includes(t.id) && t.category !== "salud").map((t) => t.label.toLowerCase());
    const need =
      d.status === "DISPONIBLE_ADOPCION"
        ? "está listo para una familia definitiva"
        : d.status === "URGENTE_HOGAR_PASO"
          ? "necesita con urgencia un hogar de paso"
          : "está en recuperación y busca padrinos";
    return `${name} es un ${d.species === "PERRO" ? "perro" : "gato"} ${stage} rescatado en ${org ? CITY_INFO[org.city].label : "nuestra ciudad"} que ${need}.${
      traits.length ? ` Se caracteriza por: ${traits.join(", ")}.` : ""
    } ${d.isSterilized ? "Se entrega esterilizado." : "Se entrega con compromiso de esterilización."} ${d.isVaccinated ? "Vacunas al día." : "Vacunación en curso."}`;
  }, [d, org]);

  const canSave = Boolean(org && d.name.trim().length >= 2 && !saving && !progress);

  const onSave = async () => {
    if (!org) return;
    setSaving(true);
    const draft: PetDraft = {
      id: newId(),
      orgId: org.id,
      orgName: org.name,
      name: d.name.trim().slice(0, 40),
      species: d.species,
      sex: d.sex,
      size: d.size,
      ageMonths: d.ageMonths,
      status: d.status,
      city: org.city,
      isSterilized: d.isSterilized,
      isVaccinated: d.isVaccinated,
      specialCondition: healthTags.length ? healthTags.join(" · ") : null,
      story: (d.customStory.trim() || autoStory).slice(0, 600),
      requiresEnclosedYard: requiresYard,
      acceptsRemoteSponsorship: true,
      vector: d.vector,
      tags: d.tags,
    };
    try {
      await savePetToOutbox(draft, photos);
      setSavedName(draft.name);
      photos.forEach((p) => URL.revokeObjectURL(p.preview));
      setPhotos([]);
      removeKey(DRAFT_KEY);
      setD({ ...EMPTY, orgId: d.orgId });
      onSaved();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : "No se pudo guardar en el celular."]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {savedName && (
        <div className="flex items-start gap-3 rounded-2xl border border-marca-500/40 bg-marca-50 p-4 text-sm text-marca-950" role="status">
          <CircleCheck className="h-5 w-5 shrink-0 text-marca-600" />
          <p>
            <strong>{savedName}</strong> quedó guardado en este celular. Se sube solo cuando haya señal (mira el contador “por subir” arriba).
            ¿Siguiente rescatado?
          </p>
        </div>
      )}

      <section className="tarjeta space-y-3 p-5">
        <h2 className="font-extrabold">1 · Organización</h2>
        {fixedOrgId ? (
          <p className="text-sm">
            {org?.name ?? "Tu organización"} · {org ? CITY_INFO[org.city].chip : ""}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {organizations.map((o) => (
              <Toggle key={o.id} active={orgId === o.id} onClick={() => set("orgId", o.id)}>
                {o.name}
                <span className="block text-xs font-medium text-slate-500">{CITY_INFO[o.city].chip}</span>
              </Toggle>
            ))}
            {organizations.length === 0 && <p className="text-sm text-slate-600">No hay organizaciones registradas aún. La administración debe crearlas.</p>}
          </div>
        )}
      </section>

      <section className="tarjeta space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold">2 · Fotos (máx. {MAX_PHOTOS})</h2>
          <span className="text-xs text-slate-500">Se comprimen a menos de 38 KB en tu celular</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {photos.map((p, i) => (
            <div key={p.preview} className="relative aspect-square overflow-hidden rounded-xl bg-slate-100">
              <img src={p.preview} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
              <button type="button" onClick={() => removePhoto(i)} className="absolute right-1.5 top-1.5 rounded-lg bg-white/90 p-1.5 text-rose-700" aria-label="Quitar foto">
                <Trash2 className="h-4 w-4" />
              </button>
              <span className="absolute inset-x-0 bottom-0 bg-slate-950/70 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">
                {p.compressedKB} KB · −{p.savingsPercent}%
              </span>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center text-xs font-bold text-slate-600">
              {progress ? <LoaderCircle className="mb-1 h-6 w-6 animate-spin text-marca-600" /> : <Camera className="mb-1 h-6 w-6 text-marca-600" />}
              {progress ?? "Tomar o elegir foto"}
              <input type="file" accept="image/*" multiple className="hidden" disabled={Boolean(progress)} onChange={(e) => void onFiles(e.target.files).finally(() => (e.target.value = ""))} />
            </label>
          )}
        </div>
        {errors.map((er) => (
          <p key={er} className="text-sm text-rose-700">
            {er}
          </p>
        ))}
      </section>

      <section className="tarjeta space-y-4 p-5">
        <h2 className="font-extrabold">3 · Identidad</h2>
        <label className="block">
          <span className="etiqueta">Nombre</span>
          <input className="campo" value={d.name} maxLength={40} onChange={(e) => set("name", e.target.value)} placeholder="Ej: Canela" />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Toggle active={d.species === "PERRO"} onClick={() => set("species", "PERRO")}>🐕 Perro</Toggle>
          <Toggle active={d.species === "GATO"} onClick={() => set("species", "GATO")}>🐈 Gato</Toggle>
          <Toggle active={d.sex === "HEMBRA"} onClick={() => set("sex", "HEMBRA")}>Hembra</Toggle>
          <Toggle active={d.sex === "MACHO"} onClick={() => set("sex", "MACHO")}>Macho</Toggle>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(["PEQUENO", "MEDIANO", "GRANDE"] as PetSize[]).map((s) => (
            <Toggle key={s} active={d.size === s} onClick={() => set("size", s)}>
              {s === "PEQUENO" ? "Pequeño" : s === "MEDIANO" ? "Mediano" : "Grande"}
            </Toggle>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {AGE_STAGES.map((a) => (
            <Toggle key={a.label} active={d.ageMonths === a.months} onClick={() => set("ageMonths", a.months)}>
              {a.label}
            </Toggle>
          ))}
        </div>
        <div className="grid gap-2">
          {STATUSES.map((s) => (
            <Toggle key={s.id} active={d.status === s.id} onClick={() => set("status", s.id)}>
              {s.label}
            </Toggle>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Toggle active={d.isSterilized} onClick={() => set("isSterilized", !d.isSterilized)}>{d.isSterilized ? "✔ Esterilizado" : "Falta esterilizar"}</Toggle>
          <Toggle active={d.isVaccinated} onClick={() => set("isVaccinated", !d.isVaccinated)}>{d.isVaccinated ? "✔ Vacunas al día" : "Vacunas pendientes"}</Toggle>
        </div>
      </section>

      <section className="tarjeta space-y-3 p-5">
        <h2 className="font-extrabold">4 · Toca lo que lo describe</h2>
        <div className="flex flex-wrap gap-2">
          {QUICK_TAGS.map((t) => {
            const active = d.tags.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTag(t.id)}
                className={`pildora ${active ? "border-marca-600 bg-marca-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}
              >
                {active ? "✓" : "+"} {t.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="tarjeta space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-extrabold">
          <Sparkles className="h-4 w-4 text-amber-500" /> 5 · Personalidad (elige un arquetipo o ajusta)
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {ARCHETYPES.map((a) => (
            <button key={a.id} type="button" onClick={() => set("vector", { ...a.vector })} className="rounded-xl border border-slate-200 p-3 text-left hover:border-marca-500">
              <span className="block text-sm font-bold">{a.name}</span>
              <span className="block text-xs text-slate-500">{a.description}</span>
            </button>
          ))}
        </div>
        {DIMENSIONS.map((dim) => (
          <div key={dim}>
            <div className="flex justify-between text-xs">
              <span className="font-bold">{PET_DIMENSION_COPY[dim].label}</span>
              <span className="text-slate-500">
                1 {PET_DIMENSION_COPY[dim].low} · 5 {PET_DIMENSION_COPY[dim].high}
              </span>
            </div>
            <div className="mt-1 grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${PET_DIMENSION_COPY[dim].label} ${n}`}
                  onClick={() => set("vector", { ...d.vector, [dim]: n })}
                  className={`h-10 rounded-lg text-sm font-extrabold ${d.vector[dim] === n ? "bg-marca-600 text-white" : "bg-slate-100 text-slate-600"}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="tarjeta space-y-2 p-5">
        <h2 className="font-extrabold">6 · Historia (se escribe sola; edítala si quieres)</h2>
        <textarea className="campo min-h-28" value={d.customStory || autoStory} maxLength={600} onChange={(e) => set("customStory", e.target.value)} />
      </section>

      <button type="button" disabled={!canSave} onClick={() => void onSave()} className="boton-primario w-full text-base">
        <CloudUpload className="h-5 w-5" /> {saving ? "Guardando…" : `Guardar y publicar${org ? ` en ${CITY_INFO[org.city].label}` : ""}`}
      </button>
      {!org && <p className="text-center text-xs text-slate-500">Elige primero la organización.</p>}
    </div>
  );
}

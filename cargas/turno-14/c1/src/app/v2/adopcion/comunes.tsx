/**
 * PIEZAS COMPARTIDAS del flujo de adopción V2 (S6 · D3): foto o ilustración del animal,
 * chip de estado y aviso "Este celular recuerda tu test".
 */
import { useState } from "react";
import { useApp } from "@/app/AppContext";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import { STATUS_CHIP } from "@/lib/pet-labels";
import { removeKey, STORAGE_KEYS } from "@/lib/safe-storage";
import type { Pet } from "@/lib/types";
import Chip, { type TonoChip } from "@/ui/v2/Chip";
import Icono from "@/ui/v2/Icono";
import { DeviceMobile, X } from "@/ui/v2/iconos/phosphor";
import { FichaPerrito } from "@/ui/v2/marca/Marca";
import { cn } from "@/ui/v2/cn";

const TONO_ESTADO: Record<Pet["status"], TonoChip> = {
  DISPONIBLE_ADOPCION: "laguna",
  EN_RECUPERACION_APADRINABLE: "violeta",
  URGENTE_HOGAR_PASO: "ambar",
  EN_PROCESO: "neutro",
  ADOPTADO: "neutro",
};

/** Estado del animal con las mismas palabras de la V1 (STATUS_CHIP): sin rojo hacia el adoptante. */
export function ChipEstadoAnimal({ status, className }: { status: Pet["status"]; className?: string }) {
  return (
    <Chip tono={TONO_ESTADO[status]} className={className}>
      {STATUS_CHIP[status].label}
    </Chip>
  );
}

/** Foto real del animal (con su miniatura borrosa de fondo) o, si no hay, la ilustración de Aleya. Sin fotos inventadas. */
export function FotoAnimal({ pet, indice = 0, eager = false, className }: { pet: Pick<Pet, "name" | "photos" | "lqip">; indice?: number; eager?: boolean; className?: string }) {
  const src = pet.photos[indice];
  const [fallo, setFallo] = useState(false);
  if (!src || fallo) {
    return (
      <div role="img" aria-label={`Ilustración de Aleya: ${pet.name} aún no tiene foto`} className={cn("flex items-center justify-center bg-durazno-50", className)}>
        <FichaPerrito tamano={96} estado="curioso" conFicha={false} />
      </div>
    );
  }
  return (
    <div className={cn("bg-superficie bg-cover bg-center", className)} style={pet.lqip ? { backgroundImage: `url("${pet.lqip}")` } : undefined}>
      <img
        src={src}
        alt={`Foto de ${pet.name}${indice > 0 ? `, foto ${indice + 1}` : ""}`}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        crossOrigin="anonymous"
        onError={() => setFallo(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

const T = TEXTOS_ADOPTANTE.avisoPerfil;

/** "Este celular recuerda tu test · Borrar" (SEG-08): mismos textos y misma acción que la V1. */
export function AvisoPerfilGuardadoV2() {
  const { profile, setProfile } = useApp();
  const [borrado, setBorrado] = useState(false);
  if (borrado && !profile) {
    return (
      <p role="status" className="m-0 rounded-[18px] bg-salvia-100 p-3 text-[15px] font-semibold text-salvia-700">
        {T.confirmacion}
      </p>
    );
  }
  if (!profile) return null;
  const borrar = () => {
    setProfile(null);
    removeKey(STORAGE_KEYS.wizardDraft);
    setBorrado(true);
  };
  return (
    <div className="flex items-center gap-3 rounded-[18px] bg-blanco p-3 shadow-[inset_0_0_0_1px_var(--color-linea)]">
      <span className="flex-none text-texto-2">
        <Icono nombre={DeviceMobile} tamano={20} />
      </span>
      <p className="m-0 min-w-0 flex-1 text-[15px]">
        <span className="font-semibold">{T.mensaje}</span>
        <span className="block text-sm text-texto-2">{T.detalle}</span>
      </p>
      <button
        type="button"
        onClick={borrar}
        className="flex min-h-11 flex-none cursor-pointer items-center gap-1.5 rounded-[14px] border-0 bg-superficie px-3 font-texto text-sm font-semibold text-tinta hover:bg-linea"
      >
        <Icono nombre={X} tamano={14} />
        {T.boton}
      </button>
    </div>
  );
}

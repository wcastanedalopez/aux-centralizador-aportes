/**
 * Aviso "Este celular recuerda tu test · Borrar" (fase A2 · SEG-08).
 * Se muestra en Inicio y Catálogo cuando hay un perfil guardado. "Borrar" quita
 * SOLO el test del adoptante (perfil y borrador): no toca la bóveda de la fundación.
 */
import { useState } from "react";
import { Smartphone, Trash2 } from "lucide-react";
import { useApp } from "@/app/AppContext";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import { removeKey, STORAGE_KEYS } from "@/lib/safe-storage";

const T = TEXTOS_ADOPTANTE.avisoPerfil;

export default function AvisoPerfilGuardado() {
  const { profile, setProfile } = useApp();
  const [borrado, setBorrado] = useState(false);

  if (borrado && !profile) {
    return (
      <p role="status" className="rounded-2xl bg-marca-50 p-3 text-sm font-semibold text-marca-900">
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
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-sm">
      <Smartphone className="h-5 w-5 shrink-0 text-slate-600" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{T.mensaje}</span>
        <span className="block text-xs text-slate-600">{T.detalle}</span>
      </p>
      <button type="button" onClick={borrar} className="boton-secundario min-h-11 shrink-0 px-3 text-xs">
        <Trash2 className="h-4 w-4" aria-hidden /> {T.boton}
      </button>
    </div>
  );
}

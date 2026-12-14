/**
 * MASCOTA V2 (S6 · D3) en /mascota/:id: una sola ruta con tres vistas (D-019, D-023, D-024):
 *  1) Ficha (por defecto) · 2) Postulación (?postular=<tipo>) · 3) Confirmación (tras enviar; limpia ?postular=).
 * Envuelta en RequiereTest (guarda del test de S2, sin cambios). Qué acción está habilitada sale de
 * evaluarAccionesFicha (src/lib/ficha-solicitud.ts), la misma lógica que la V1 (DOM-02 y bloqueo ético).
 */
import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { useApp } from "@/app/AppContext";
import RequiereTest from "@/components/RequiereTest";
import { evaluarAccionesFicha } from "@/lib/ficha-solicitud";
import { matchPetWithProfile } from "@/lib/matching-engine";
import { fetchPet } from "@/lib/supabase-service";
import type { AdopterProfile, ApplicationType, Pet } from "@/lib/types";
import { BotonEnlace } from "@/ui/v2/Button";
import Card from "@/ui/v2/Card";
import Skeleton from "@/ui/v2/Skeleton";
import { CONTENEDOR } from "../publica/estilo";
import { cn } from "@/ui/v2/cn";
import ConfirmacionV2 from "./ConfirmacionV2";
import FichaV2 from "./FichaV2";
import PostulacionV2 from "./PostulacionV2";
import { parametroTipoSolicitud } from "./postulacion-logica";
import type { EnvioPostulacion } from "./tipos-envio";

function VistaMascota({ profile }: { profile: AdopterProfile }) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [pet, setPet] = useState<Pet | null | undefined>(undefined);
  const [envio, setEnvio] = useState<EnvioPostulacion | null>(null);

  useEffect(() => {
    let vivo = true;
    if (id)
      fetchPet(id).then((p) => {
        if (vivo) setPet(p);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  const match = useMemo(() => (pet ? matchPetWithProfile(pet, profile) : null), [pet, profile]);

  if (pet === undefined)
    return (
      <div className={cn(CONTENEDOR, "pt-8 pb-16")}>
        <Skeleton variante="texto" lineas={4} />
      </div>
    );
  if (pet === null || !match)
    return (
      <div className={cn(CONTENEDOR, "pt-8 pb-16")}>
        <Card radio={28} className="mx-auto flex max-w-md flex-col items-center gap-4 p-6 text-center">
          <p className="m-0 font-semibold">No encontramos este animal. Puede que ya tenga familia.</p>
          <BotonEnlace to="/catalogo">Ver catálogo</BotonEnlace>
        </Card>
      </div>
    );

  if (envio?.ok) return <ConfirmacionV2 pet={pet} match={match} envio={envio} />;

  const pedido = parametroTipoSolicitud(params.get("postular"));
  if (pedido) {
    // El parámetro pasa por la misma lógica que la V1: DOM-02 y bloqueo ético (no se abre por URL lo que la Ficha no ofrece).
    const estado = evaluarAccionesFicha(profile, match, pedido, pet.name);
    if (estado.acciones[estado.tipoSeleccionado].habilitado) {
      return (
        <PostulacionV2
          pet={pet}
          profile={profile}
          match={match}
          tipo={pedido}
          onSalir={`/mascota/${pet.id}`}
          onEnviado={(r) => {
            setEnvio(r);
            // Recargar no reenvía: se quita ?postular= de la dirección (D-024).
            setParams({}, { replace: true });
          }}
        />
      );
    }
  }

  const alPostular = (tipo: ApplicationType) => setParams({ postular: tipo });
  return <FichaV2 pet={pet} profile={profile} match={match} onPostular={alPostular} />;
}

function ConPerfil() {
  const { profile } = useApp();
  return profile ? <VistaMascota profile={profile} /> : null;
}

export default function MascotaV2() {
  return (
    <RequiereTest>
      <ConPerfil />
    </RequiereTest>
  );
}

import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import LegalAdoptionContract from "@/components/LegalAdoptionContract";
import RequireMembership from "@/components/RequireMembership";
import { fetchPet, listApplications } from "@/lib/supabase-service";
import type { ApplicationRecord, Membership, Pet } from "@/lib/types";

function ContratoInner({ membership }: { membership: Membership }) {
  const [params] = useSearchParams();
  const applicationId = params.get("solicitud");
  const [state, setState] = useState<{ app: ApplicationRecord | null; pet: Pet | null; loading: boolean }>({ app: null, pet: null, loading: true });

  useEffect(() => {
    let alive = true;
    (async () => {
      const apps = await listApplications().catch(() => []);
      const app = applicationId ? (apps.find((a) => a.id === applicationId) ?? null) : (apps.find((a) => a.status === "APROBADO") ?? null);
      const pet = app ? await fetchPet(app.petId).catch(() => null) : null;
      if (alive) setState({ app, pet, loading: false });
    })();
    return () => {
      alive = false;
    };
  }, [applicationId]);

  if (state.loading) return <p className="py-10 text-center text-sm text-slate-500">Cargando solicitud…</p>;
  if (!state.app)
    return (
      <div className="tarjeta mx-auto max-w-md p-6 text-center">
        <p className="font-bold">Abre el acta desde el Semáforo</p>
        <p className="mt-1 text-sm text-slate-600">En el panel, toca “Abrir acta” en una solicitud verde o amarilla.</p>
        <Link to="/panel" className="boton-primario mt-4">
          Ir al Semáforo
        </Link>
      </div>
    );

  return <LegalAdoptionContract application={state.app} pet={state.pet} orgName={state.pet?.orgName ?? membership.orgName ?? "La organización"} />;
}

export default function Contrato() {
  return <RequireMembership>{(m) => <ContratoInner membership={m} />}</RequireMembership>;
}

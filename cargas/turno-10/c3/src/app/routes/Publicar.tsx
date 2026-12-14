import { useEffect, useState } from "react";
import OutboxPanel from "@/components/OutboxPanel";
import PetQuickTagger from "@/components/PetQuickTagger";
import RequireMembership from "@/components/RequireMembership";
import { useOutbox } from "@/components/useOutbox";
import { listOrganizations } from "@/lib/supabase-service";
import type { Membership, OrganizationOption } from "@/lib/types";

function PublicarInner({ membership }: { membership: Membership }) {
  const [orgs, setOrgs] = useState<OrganizationOption[]>([]);
  const { syncNow } = useOutbox();

  useEffect(() => {
    listOrganizations().then(setOrgs);
  }, []);

  const visible = membership.role === "ORG_EDITOR" ? orgs.filter((o) => o.id === membership.orgId) : orgs;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Publicar un rescatado</h1>
        <p className="text-sm text-slate-600">Funciona sin señal: lo que guardes queda en este celular y se sube solo.</p>
      </div>
      <OutboxPanel />
      <PetQuickTagger
        organizations={visible}
        fixedOrgId={membership.role === "ORG_EDITOR" ? membership.orgId : null}
        onSaved={() => void syncNow(true)}
      />
    </div>
  );
}

export default function Publicar() {
  return <RequireMembership>{(m) => <PublicarInner membership={m} />}</RequireMembership>;
}

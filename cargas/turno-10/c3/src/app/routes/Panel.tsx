import { Link } from "react-router";
import { Camera, LogOut, ShieldCheck } from "lucide-react";
import { useApp } from "@/app/AppContext";
import FoundationTriageDashboard from "@/components/FoundationTriageDashboard";
import RequireMembership from "@/components/RequireMembership";
import { signOut } from "@/lib/supabase-service";

export default function Panel() {
  const { city, demo, refreshMembership } = useApp();
  return (
    <RequireMembership>
      {(m) => (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3 text-sm shadow-sm">
            <span>
              <strong>{m.orgName ?? "Curaduría"}</strong> · {m.role === "ORG_EDITOR" ? "Fundación" : m.role === "CURADOR" ? "Curaduría" : "Administración"}
            </span>
            <span className="flex flex-wrap gap-2">
              <Link to="/publicar" className="boton-secundario min-h-10 px-3 text-xs">
                <Camera className="h-4 w-4" /> Publicar
              </Link>
              <Link to="/escudo" className="boton-secundario min-h-10 px-3 text-xs">
                <ShieldCheck className="h-4 w-4" /> Escudo
              </Link>
              {!demo && (
                <button type="button" onClick={() => void signOut().then(refreshMembership)} className="boton-secundario min-h-10 px-3 text-xs">
                  <LogOut className="h-4 w-4" /> Salir
                </button>
              )}
            </span>
          </div>
          <FoundationTriageDashboard defaultCity={city} />
        </div>
      )}
    </RequireMembership>
  );
}

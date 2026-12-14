import { useLocation, useNavigate } from "react-router";
import { Sparkles } from "lucide-react";
import { useApp } from "@/app/AppContext";
import AdopterPsychometricWizard from "@/components/AdopterPsychometricWizard";
import type { EstadoGuardaTest } from "@/components/RequiereTest";
import { TEXTOS_ADOPTANTE } from "@/data/textos-adoptante";
import { destinoTrasTest } from "@/lib/guarda-test";

export default function TestCompatibilidad() {
  const { city, setCity, setProfile } = useApp();
  const navigate = useNavigate();
  // S2 · Si llegó desde la guarda del catálogo, explica por qué y, al terminar, vuelve a donde iba.
  const guarda = (useLocation().state ?? null) as Partial<EstadoGuardaTest> | null;
  const vieneDeGuarda = guarda?.motivo === "guarda-test";
  return (
    <div className="space-y-4">
      {vieneDeGuarda && (
        <div className="mx-auto max-w-2xl rounded-2xl bg-marca-50 p-4 text-sm text-marca-950" role="status" data-prueba="aviso-guarda-test">
          <p className="flex items-center gap-2 font-bold">
            <Sparkles className="h-4 w-4" /> {TEXTOS_ADOPTANTE.guardaTest.titulo}
          </p>
          <p className="mt-1">{TEXTOS_ADOPTANTE.guardaTest.detalle}</p>
        </div>
      )}
      <AdopterPsychometricWizard
        initialCity={city}
        onCompleted={(profile) => {
          setProfile(profile);
          setCity(profile.city);
          navigate(vieneDeGuarda ? destinoTrasTest(guarda?.desde) : "/catalogo");
        }}
      />
    </div>
  );
}

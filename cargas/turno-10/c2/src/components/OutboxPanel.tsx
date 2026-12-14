/**
 * Bandeja de salida visible: qué expedientes esperan señal, cuántos intentos
 * llevan y por qué fallaron. Transparencia total para el trabajo de campo.
 */
import { useEffect, useState } from "react";
import { CloudUpload, HardDrive, RefreshCw } from "lucide-react";
import { useOutbox } from "@/components/useOutbox";
import { listJobs, onOutboxChange, storageEstimate, type OutboxJob } from "@/lib/offline-vault";
import type { PetDraft } from "@/lib/supabase-service";

export default function OutboxPanel() {
  const { syncing, syncNow, lastReport } = useOutbox();
  const [jobs, setJobs] = useState<OutboxJob<PetDraft>[]>([]);
  const [storage, setStorage] = useState<{ usedMB: number; quotaMB: number } | null>(null);

  useEffect(() => {
    const load = () => {
      listJobs<PetDraft>().then(setJobs).catch(() => setJobs([]));
      storageEstimate().then(setStorage);
    };
    load();
    return onOutboxChange(load);
  }, []);

  return (
    <section className="tarjeta space-y-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-extrabold">
          <CloudUpload className="h-5 w-5 text-marca-600" /> Bandeja de salida ({jobs.length})
        </h2>
        <button type="button" disabled={syncing || jobs.length === 0} onClick={() => void syncNow(true)} className="boton-secundario min-h-10 px-3 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} /> Subir ahora
        </button>
      </div>
      {jobs.length === 0 ? (
        <p className="text-sm text-slate-600">Todo está subido. ✔</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {jobs.map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <strong>{j.payload.name}</strong> · {j.photos.length} foto(s) · {Math.round(j.photos.reduce((a, p) => a + p.blob.size, 0) / 1024)} KB
                {j.lastError && <span className="block text-xs text-rose-700">Último error: {j.lastError}</span>}
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${j.status === "ERROR" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"}`}>
                {j.status === "ERROR" ? `Reintento #${j.attempts}` : j.status === "SUBIENDO" ? "Subiendo…" : "Esperando señal"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {lastReport && lastReport.uploaded > 0 && <p className="text-xs text-marca-800">Se subieron {lastReport.uploaded} expediente(s) en la última sincronización.</p>}
      {storage && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <HardDrive className="h-3.5 w-3.5" /> Espacio usado por la app en este celular: {storage.usedMB} MB de {storage.quotaMB} MB disponibles
        </p>
      )}
    </section>
  );
}

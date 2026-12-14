/**
 * Lógica pura (y un hook) de los componentes de la V2, aparte de los componentes
 * para que Fast Refresh funcione y para probarla sin DOM.
 */
import { useSyncExternalStore } from "react";
import type { Historia } from "@/data/historias";
import type { EstadoPerrito } from "./marca/Marca";

export function porcentajeSeguro(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  return Math.min(100, Math.max(0, Math.round(valor)));
}

function suscribir(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useEnLinea(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => navigator.onLine,
    () => true,
  );
}

export function textoConexion(enLinea: boolean, pendientes = 0): string {
  if (!enLinea) return "Sin conexión";
  return pendientes > 0 ? `En línea · ${pendientes} por subir` : "En línea · todo guardado";
}

export function vozDisponible(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

export function estadoPerritoTest(moviendo: boolean, eligio: boolean): EstadoPerrito {
  if (moviendo) return "movimiento";
  return eligio ? "feliz" : "curioso";
}

export const ETIQUETA_REAL = "Historia real";
export const ETIQUETA_EJEMPLO = "Ejemplo";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Solo las historias completas, marcadas `autorizada: true` y con fecha de autorización escrita. */
export function historiasAutorizadas(lista: readonly Historia[]): Historia[] {
  return lista.filter((h) => h.autorizada === true && FECHA.test(h.autorizadaEl.trim()) && h.foto.trim() !== "" && h.alt.trim() !== "" && h.titulo.trim() !== "");
}

export function siguienteIndice(actual: number, total: number): number {
  return total <= 0 ? 0 : (actual + 1) % total;
}

export function anteriorIndice(actual: number, total: number): number {
  return total <= 0 ? 0 : (actual - 1 + total) % total;
}

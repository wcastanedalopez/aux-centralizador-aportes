// Qué archivos de dist/ NO entran al precache del Service Worker (los usa vite.config.ts).
//  - sw.js (no se cachea a sí mismo), mapas de código, _headers y robots.txt.
//  - /historias/*: fotos de familias adoptantes (D-063). Pesan más que el resto de la app junta
//    y no hacen falta sin conexión: se piden a la red y las guarda el caché HTTP del navegador
//    (customHttp.yml les da una semana). El Inicio se ve completo sin ellas.
export const PREFIJOS_FUERA_DEL_PRECACHE = ["/historias/"];

/** @param {string} rel ruta relativa a dist/ con "/" inicial, p. ej. "/assets/index-X.js" */
export function excluidoDelPrecache(rel) {
  return rel === "/sw.js" || rel.endsWith(".map") || rel === "/_headers" || rel === "/robots.txt" || PREFIJOS_FUERA_DEL_PRECACHE.some((p) => rel.startsWith(p));
}

// =============================================================================
//  ALCANCE DE LA HOJA V2 (S4 · D1 · D-039) · plugin de PostCSS para vite.config.ts
//
//  Problema: la V1 y la V2 compilan Tailwind por separado y comparten nombres de
//  utilidades (.flex, .hidden, .lg:hidden…). Con la bandera encendida, la hoja V2
//  se carga DESPUÉS de la V1; dentro de la misma capa `utilities`, su `.hidden`
//  ganaría sobre el `lg:inline-flex` de la V1 y escondería botones de la V1.
//
//  Solución: cada selector de utilidad de la hoja V2 se limita a los elementos de
//  un shell V2 con `:where([data-tema], [data-tema] *)`. `:where()` no suma
//  especificidad, así que dentro de la V2 el orden de Tailwind se conserva; fuera
//  de [data-tema] (toda la V1) la hoja V2 no aplica.
//  Solo toca v2.css y galeria.css; la hoja de la V1 no cambia.
// =============================================================================

export const ALCANCE = ":where([data-tema], [data-tema] *)";
const HOJAS_V2 = /\/src\/(?:ui\/v2\/estilos\/v2|dev\/galeria-v2\/galeria)\.css$/;

/** Inserta el alcance antes del primer pseudo-elemento (::x), o al final. */
export function conAlcance(selector) {
  const s = selector.trim();
  if (s.includes("&") || s.includes(ALCANCE)) return s;
  const m = /(?<!\\)::/.exec(s);
  return m ? `${s.slice(0, m.index)}${ALCANCE}${s.slice(m.index)}` : `${s}${ALCANCE}`;
}

/** ¿El nodo está dentro de @layer utilities (y no dentro de @keyframes)? */
function enUtilidades(nodo) {
  let utilidades = false;
  for (let p = nodo.parent; p; p = p.parent) {
    if (p.type === "atrule" && /keyframes$/i.test(p.name)) return false;
    if (p.type === "rule") return false; // regla anidada: hereda el alcance de su padre
    if (p.type === "atrule" && p.name === "layer" && p.params.trim() === "utilities") utilidades = true;
  }
  return utilidades;
}

export function alcanceV2() {
  return {
    postcssPlugin: "aleya-alcance-v2",
    Once(root) {
      const archivo = (root.source?.input.file ?? "").replace(/\\/g, "/");
      if (!HOJAS_V2.test(archivo)) return;
      root.walkRules((regla) => {
        if (!enUtilidades(regla)) return;
        regla.selectors = regla.selectors.map(conAlcance);
      });
    },
  };
}
alcanceV2.postcss = true;

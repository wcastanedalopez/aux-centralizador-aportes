/**
 * HISTORIAS DE HOGAR (Inicio V2 · HANDOFF §7 y §8 · D-030, revertida en lo de las fotos por D-063).
 * ============================================================================
 *  Estas fotos tienen AUTORIZACIÓN ESCRITA de las 4 familias (Apolo, Siki,
 *  Trueno y Luna) para publicarlas, confirmada por Adriana el 13-dic-2026
 *  (docs/auditoria/DECISIONES.md, D-063; Ley 1581). Son de perros YA adoptados:
 *  jamás se usan en el catálogo.
 *
 *  Las imágenes se generan con `npm run historias:convertir` (WebP calidad 0,8
 *  en 480, 960 y 1600 px, sin agrandar y SIN EXIF/GPS) y se comprueban con
 *  `npm run historias:verificar`. Viven en public/historias/ y NO se agregan al
 *  precache del Service Worker (vite.config.ts).
 *
 *  Para retirar una foto (si una familia cambia de idea): pon `autorizada: false`
 *  (la historia desaparece y las demás pantallas vuelven a su ilustración) y
 *  borra el archivo de public/historias/ en el mismo cambio.
 *  Si esta lista queda vacía, HistoriasDeHogar no se muestra y nada dice
 *  "Historia real".
 * ============================================================================
 *  Cómo agregar una historia (zona de Adriana y la Psicóloga):
 *   1. Guarda la autorización firmada fuera del repositorio.
 *   2. Convierte la foto con el script (sin EXIF) y agrégala aquí.
 *   3. El `alt` describe qué animal es, cómo es y qué hace (HANDOFF §8.5).
 */

/** Una foto publicada, en varios anchos (srcset) y con su encuadre. */
export interface FotoHogar {
  /** Ruta pública de la versión por omisión (960 px, o el mayor ancho disponible). */
  foto: string;
  /** Lista srcset con los anchos que existen en public/historias/ (nunca más grandes que el original). */
  srcset: string;
  /** Texto alternativo descriptivo, obligatorio. */
  alt: string;
  /** Encuadre CSS object-position (p. ej. "50% 22%"). */
  encuadre: string;
  /** La familia autorizó por escrito publicarla. Con `false` no se muestra en ninguna pantalla. */
  autorizada: boolean;
}

export interface Historia extends Omit<FotoHogar, "srcset"> {
  /** Opcional solo para pruebas con rutas inventadas; las historias reales siempre lo traen. */
  srcset?: string;
  /** Título (p. ej. "Apolo encontró su hogar"). */
  titulo: string;
  /** Subtítulo (p. ej. "Adoptado · compartida por su familia"). */
  subtitulo: string;
  /** Fecha (AAAA-MM-DD) de la autorización escrita de la familia. Sin ella, no hay historia. */
  autorizadaEl: string;
}

/** Fecha en que Adriana confirmó por escrito la autorización de las 4 familias (D-063). */
const AUTORIZADAS_EL = "2026-12-13";

/** Arma la ruta por omisión y el srcset a partir del nombre del archivo y de los anchos que existen. */
function responsiva(nombre: string, anchos: readonly number[]): Pick<FotoHogar, "foto" | "srcset"> {
  const mayor = anchos[anchos.length - 1]!;
  const porOmision = anchos.includes(960) ? 960 : mayor;
  return {
    foto: `/historias/${nombre}-${porOmision}.webp`,
    srcset: anchos.map((a) => `/historias/${nombre}-${a}.webp ${a}w`).join(", "),
  };
}

/**
 * Orden y encuadres de LEEME.md; títulos y textos literales de InicioV4.dc.html.
 * Anchos disponibles = los menores o iguales al original (ver convertir-historias.mjs).
 */
export const HISTORIAS: readonly Historia[] = [
  {
    ...responsiva("apolo-brazos", [480]),
    alt: "Apolo, un perro criollo negro y café, mira a la cámara en brazos de su familia",
    encuadre: "50% 22%",
    titulo: "Apolo encontró su hogar",
    subtitulo: "Adoptado · compartida por su familia",
    autorizada: true,
    autorizadaEl: AUTORIZADAS_EL,
  },
  {
    ...responsiva("siki", [480]),
    alt: "Siki, una perrita blanca de ojos de distinto color, sentada en la puerta de su casa con la boca abierta",
    encuadre: "50% 6%",
    titulo: "Siki encontró su hogar",
    subtitulo: "Adoptada · compartida por su familia",
    autorizada: true,
    autorizadaEl: AUTORIZADAS_EL,
  },
  {
    ...responsiva("luna", [480, 960]),
    alt: "Luna, una perrita criolla color miel, apoya su pata en la mano de su familia",
    encuadre: "50% 62%",
    titulo: "Luna encontró su hogar",
    subtitulo: "Adoptada · compartida por su familia",
    autorizada: true,
    autorizadaEl: AUTORIZADAS_EL,
  },
  {
    ...responsiva("trueno-apolo", [480, 960]),
    alt: "Trueno y Apolo duermen juntos sobre su cama con estampado de huellas",
    encuadre: "42% 60%",
    titulo: "Trueno y Apolo, hermanos de hogar",
    subtitulo: "Adoptados · compartida por su familia",
    autorizada: true,
    autorizadaEl: AUTORIZADAS_EL,
  },
];

/**
 * Las demás fotos autorizadas, donde las maquetas v4 las ponen y la pantalla existe en la V2.
 * "Tu casa tiene que decir que sí" (trueno.jpg) no existe en la V2 (D-030): esa foto no se publica.
 */
export const FOTOS_HOGAR = {
  /** Guía "La regla 3-3-3" del Inicio. */
  guia333: {
    ...responsiva("trueno-apolo", [480, 960]),
    alt: "Trueno y Apolo descansan juntos en su rincón de la casa",
    encuadre: "45% 62%",
    autorizada: true,
  },
  /** Tarjeta "Adoptar" de "Tres formas de ayudar". */
  adoptar: {
    ...responsiva("apolo-sofa", [480]),
    alt: "Apolo descansa en el sofá de su casa junto a su familia",
    encuadre: "62% 30%",
    autorizada: true,
  },
  /** Panel del Ingreso (/ingresar), en lugar de la mascota. Dos encuadres: escritorio y celular. */
  ingreso: {
    ...responsiva("luna", [480, 960]),
    alt: "Luna, una perrita criolla adoptada, apoya su pata en la mano de su familia",
    encuadre: "50% 68%",
    encuadreMovil: "50% 88%",
    autorizada: true,
  },
} as const satisfies Record<string, FotoHogar & { encuadreMovil?: string }>;

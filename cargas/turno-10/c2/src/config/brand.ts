/**
 * ============================================================================
 *  CONFIGURACIÓN CENTRAL DE MARCA Y TERRITORIO
 * ============================================================================
 *  ¿Quieres cambiar el nombre del proyecto? Cambia SOLO la línea ACTIVE_BRAND.
 *  Opciones evaluadas en la génesis del proyecto: "Aleya", "Kálido", "Kanas".
 *
 *  REGLA INQUEBRANTABLE: el software opera EXCLUSIVAMENTE en dos ciudades:
 *  Riohacha (La Guajira) y Armenia (Quindío). No agregues más ciudades aquí:
 *  la base de datos las rechaza con CHECK (ciudad IN ('Riohacha','Armenia'))
 *  y el script `npm run verificar:ciudades` bloquea el build si aparecen
 *  municipios descartados en el código.
 * ============================================================================
 */

const BRAND_OPTIONS = {
  Aleya: {
    name: "Aleya",
    tagline: "Adopción ética con ciencia y corazón",
    domainHint: "aleya.pages.dev",
  },
  Kálido: {
    name: "Kálido",
    tagline: "Hogares cálidos para vidas rescatadas",
    domainHint: "kalido.pages.dev",
  },
  Kanas: {
    name: "Kanas",
    tagline: "Ganas de hogar, compatibilidad real",
    domainHint: "kanas.pages.dev",
  },
} as const;

export type BrandKey = keyof typeof BRAND_OPTIONS;

/** ⬇️ CAMBIA AQUÍ EL NOMBRE (1 segundo): "Aleya" | "Kálido" | "Kanas" */
export const ACTIVE_BRAND: BrandKey = "Aleya";

export const BRAND = BRAND_OPTIONS[ACTIVE_BRAND];

/** Las DOS únicas ciudades donde opera el software. */
export const CITIES = ["Riohacha", "Armenia"] as const;
export type City = (typeof CITIES)[number];

export interface CityInfo {
  id: City;
  emoji: string;
  label: string;
  department: string;
  /** Texto corto del selector binario de un toque. */
  chip: string;
  /** Particularidades clínicas/contextuales que alimentan textos y alertas. */
  context: string;
}

export const CITY_INFO: Record<City, CityInfo> = {
  Riohacha: {
    id: "Riohacha",
    emoji: "🌴",
    label: "Riohacha",
    department: "La Guajira",
    chip: "🌴 Riohacha (La Guajira)",
    context:
      "Calor intenso todo el año, alta presión de garrapatas (Ehrlichia) y conectividad móvil intermitente: prioriza sombra, agua fresca y antipulgas al día.",
  },
  Armenia: {
    id: "Armenia",
    emoji: "☕",
    label: "Armenia",
    department: "Quindío",
    chip: "☕ Armenia (Quindío)",
    context:
      "Clima templado y lluvioso, mayor proporción de apartamentos: prioriza mallas de seguridad en ventanas/balcones y paseos diarios bajo techo cuando llueve.",
  },
};

export function isCity(value: unknown): value is City {
  return typeof value === "string" && (CITIES as readonly string[]).includes(value);
}

export function otherCity(city: City): City {
  return city === "Riohacha" ? "Armenia" : "Riohacha";
}

/** Fechas maestras del cronograma (calibradas al 17-oct-2026). */
export const PROJECT_DATES = {
  baseline: "2026-10-17",
  riohachaFieldWindowEnds: "2026-11-22",
  launch: "2026-12-20",
} as const;

/**
 * Versión del texto de consentimiento Habeas Data (Ley 1581 de 2012).
 * v2 (A2): agrega el cruce confidencial con reportes del Escudo (CUM-04) y la
 * declaración de mayoría de edad (CUM-05). Textos en src/data/textos-adoptante.ts.
 */
export const CONSENT_VERSION = "habeas-data-v2-2026-12";

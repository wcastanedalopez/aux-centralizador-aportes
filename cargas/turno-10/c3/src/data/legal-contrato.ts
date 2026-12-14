/**
 * TEXTO DEL ACTA DE ADOPCIÓN Y TENENCIA RESPONSABLE (plantilla).
 *
 * ⚖️ IMPORTANTE: plantilla redactada para el piloto. ANTES del lanzamiento
 * (20-dic-2026) debe revisarla un abogado o el consultorio jurídico de una
 * universidad (servicio gratuito). Ver tarea en el cronograma.
 *
 * Zona segura: puedes ajustar redacción. No borres los marcadores ${...}.
 */
import { BRAND, CITY_INFO, type City } from "@/config/brand";

export interface ContractFields {
  contractNumber: string;
  city: City;
  orgName: string;
  orgRepresentative: string;
  adopterName: string;
  adopterDocument: string;
  adopterAddress: string;
  adopterPhone: string;
  petName: string;
  petSpecies: "PERRO" | "GATO";
  petSex: "MACHO" | "HEMBRA";
  petAgeLabel: string;
  petIsSterilized: boolean;
  petIsVaccinated: boolean;
  petSpecialCondition: string | null;
  sterilizationDeadlineDays: number;
  trialPeriodDays: number;
  dateLabel: string;
}

export interface Clause {
  title: string;
  body: string;
}

export const LEGAL_FRAMEWORK =
  "Ley 84 de 1989 · Ley 1774 de 2016 · Ley 1581 de 2012 y Decreto 1074 de 2015 · Ley 527 de 1999 y Decreto 2364 de 2012";

export function buildClauses(f: ContractFields): Clause[] {
  const animal = f.petSpecies === "PERRO" ? (f.petSex === "HEMBRA" ? "la perra" : "el perro") : f.petSex === "HEMBRA" ? "la gata" : "el gato";
  const clauses: Clause[] = [
    {
      title: "PRIMERA · Objeto y reconocimiento como ser sintiente",
      body: `${f.orgName} (en adelante, LA ORGANIZACIÓN) entrega en adopción a ${f.adopterName} (en adelante, EL ADOPTANTE) a ${animal} ${f.petName}, quien es reconocido como ser sintiente y no como cosa (Ley 1774 de 2016). EL ADOPTANTE lo recibe como integrante de su familia y nunca como instrumento de vigilancia, reproducción o comercio.`,
    },
    {
      title: "SEGUNDA · Obligaciones de bienestar",
      body: `EL ADOPTANTE garantizará alimento y agua suficientes, refugio con sombra y resguardo de la lluvia, atención veterinaria oportuna (incluida la prevención de garrapatas y hemoparásitos), paseos o estímulo diarios y trato libre de dolor, miedo y castigo físico. Queda prohibido mantenerlo encadenado, aislado o confinado de forma permanente. ${CITY_INFO[f.city].context}`,
    },
    {
      title: "TERCERA · Esterilización y prohibición de reproducción",
      body: f.petIsSterilized
        ? `${f.petName} se entrega esterilizado(a). EL ADOPTANTE no permitirá su uso con fines reproductivos ni comerciales.`
        : `EL ADOPTANTE se obliga a esterilizar a ${f.petName} en un plazo máximo de ${f.sterilizationDeadlineDays} días calendario y a enviar el soporte veterinario a LA ORGANIZACIÓN. La reproducción deliberada es causal de terminación del acta y de restitución del animal.`,
    },
    {
      title: "CUARTA · Prohibición de venta, cesión o abandono (cláusula de retorno)",
      body: `EL ADOPTANTE no podrá vender, rifar, regalar ni ceder a ${f.petName} a terceros. Si por fuerza mayor no puede continuar con su cuidado, avisará de inmediato a LA ORGANIZACIÓN para coordinar su retorno o reubicación segura. El abandono y el maltrato son conductas sancionables conforme a la Ley 84 de 1989 y la Ley 1774 de 2016.`,
    },
    {
      title: "QUINTA · Adaptación y seguimiento (regla 3-3-3)",
      body: `EL ADOPTANTE entiende que los primeros 3 días, 3 semanas y 3 meses son de adaptación, y enviará fotos o videos de seguimiento por WhatsApp los días 3, 15, 30 y 90 después de la entrega. Ante dificultades de convivencia, consultará primero a LA ORGANIZACIÓN antes de tomar cualquier decisión.`,
    },
  ];
  if (f.trialPeriodDays > 0) {
    clauses.push({
      title: "SEXTA · Periodo de adopción a prueba",
      body: `Las partes acuerdan un periodo de prueba de ${f.trialPeriodDays} días calendario. Si durante ese periodo la convivencia no es viable para el bienestar de ${f.petName}, EL ADOPTANTE lo devolverá directamente a LA ORGANIZACIÓN (nunca a terceros ni a la calle), sin sanción.`,
    });
  }
  clauses.push(
    {
      title: `${f.trialPeriodDays > 0 ? "SÉPTIMA" : "SEXTA"} · Condición resolutoria`,
      body: `El incumplimiento grave de estas obligaciones, comprobado por LA ORGANIZACIÓN, faculta a esta para solicitar la restitución de ${f.petName}, sin perjuicio de las denuncias ante las autoridades competentes.`,
    },
    {
      title: `${f.trialPeriodDays > 0 ? "OCTAVA" : "SÉPTIMA"} · Datos personales (Ley 1581 de 2012)`,
      body: `EL ADOPTANTE autoriza de forma previa, expresa e informada a LA ORGANIZACIÓN para tratar los datos de esta acta con la única finalidad de verificar el bienestar del animal y hacer el seguimiento post-adopción. Puede conocer, actualizar, rectificar y suprimir sus datos escribiendo a LA ORGANIZACIÓN. ${BRAND.name} solo conserva la huella criptográfica del documento, no su contenido.`,
    },
    {
      title: `${f.trialPeriodDays > 0 ? "NOVENA" : "OCTAVA"} · Firma electrónica (Ley 527 de 1999 y Decreto 2364 de 2012)`,
      body: `Las partes acuerdan firmar mediante firma electrónica compuesta por: el trazo manuscrito en pantalla, la fecha y hora del dispositivo y del servidor, la huella SHA-256 del documento completo y el mensaje de confirmación enviado desde el WhatsApp de EL ADOPTANTE (${f.adopterPhone}). Las partes reconocen este mecanismo como confiable y apropiado para este acuerdo.`,
    },
  );
  return clauses;
}

/** Radicado legible y sin datos personales: ACTA-RIO-20261019-7F3A */
export function newContractNumber(city: City): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = crypto.getRandomValues(new Uint16Array(1))[0]!.toString(16).toUpperCase().padStart(4, "0");
  return `ACTA-${city === "Riohacha" ? "RIO" : "ARM"}-${ymd}-${rand}`;
}

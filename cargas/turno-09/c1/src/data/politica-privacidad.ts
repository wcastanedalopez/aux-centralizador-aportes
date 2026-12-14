/**
 * ============================================================================
 *  ZONA SEGURA DE LA PSICÓLOGA · POLÍTICA DE TRATAMIENTO DE DATOS (fase A4)
 * ============================================================================
 *  Texto de /privacidad (Ley 1581 de 2012 y Decreto 1074 de 2015). Puedes
 *  mejorar la redacción entre comillas, pero:
 *   - Si cambias algo de fondo (finalidades, plazos, derechos), sube
 *     POLITICA_VERSION y avisa: un abogado debe revisarlo.
 *   - Los plazos de conservación NO se escriben a mano: salen del código
 *     (RETENCION_SERVIDOR y las constantes de retencion-dispositivo.ts). Si no
 *     coinciden con las migraciones, `npm test` falla (politica-privacidad.test.ts).
 *   - Los datos del responsable se llenan en src/config/responsable.ts.
 *
 *  Este archivo está excluido del guardián territorial porque muestra el
 *  domicilio del responsable, que puede estar en cualquier ciudad.
 *
 *  Estado: PENDIENTE VALIDACIÓN LEGAL (no hay abogado; ver informes/A4.md §5).
 * ============================================================================
 */
import { CAMPOS_RESPONSABLE, PENDIENTE, RESPONSABLE, type CampoResponsable, type DatosResponsable } from "@/config/responsable";
import { ACTA_TTL_DAYS, PROFILE_TTL_DAYS } from "@/lib/retencion-dispositivo";

export const POLITICA_VERSION = "politica-datos-v1-2026-12";
/** Fecha de entrada en vigencia (AAAA-MM-DD): el lanzamiento. */
export const POLITICA_VIGENCIA = "2026-12-20";

/**
 * Plazos que hoy aplica el servidor. Deben ser IGUALES a la última
 * private.purge_expired_data() y al vencimiento de private.security_hash_alerts.
 */
export const RETENCION_SERVIDOR = {
  descartadoDias: 180,
  filtroDias: 365,
  limitesDias: 2,
  bitacoraEscudoDias: 365,
  escudoAnios: 5,
} as const;

/** Ley 1581, arts. 14 y 15 (días hábiles). */
export const PLAZOS = {
  consulta: { dias: 10, prorroga: 5 },
  reclamo: { dias: 15, prorroga: 8 },
} as const;

// ----------------------------------------------------------------------------
// 1. Responsables
// ----------------------------------------------------------------------------
const ETIQUETA: Record<CampoResponsable, string> = {
  NOMBRES: "Nombres",
  CIUDAD: "Ciudad (domicilio)",
  DIRECCION: "Dirección para notificaciones",
  CORREO: "Correo para consultas y reclamos",
  TELEFONO: "Teléfono o WhatsApp",
};

export function contactoResponsable(r: DatosResponsable = RESPONSABLE) {
  return CAMPOS_RESPONSABLE.map((campo) => {
    const valor = r[campo].trim();
    return { campo, etiqueta: ETIQUETA[campo], valor, pendiente: valor === "" || valor.includes(PENDIENTE) };
  });
}

// ----------------------------------------------------------------------------
// 2. Tratamiento y finalidades, por tipo de dato
// ----------------------------------------------------------------------------
export interface Tratamiento {
  id: "test" | "postulacion" | "cedula" | "fotos-tareas" | "acta" | "escudo";
  titulo: string;
  datos: string;
  finalidad: string;
  donde: string;
}

export const TRATAMIENTOS: Tratamiento[] = [
  {
    id: "test",
    titulo: "Test de compatibilidad",
    datos: "Tus respuestas a las preguntas del test y tu ciudad. No pedimos teléfono ni nombre para hacerlo.",
    finalidad: "Calcular tu compatibilidad y mostrarte los animales que mejor encajan con tu hogar.",
    donde: `Solo en tu celular, sin tu WhatsApp, durante ${PROFILE_TTL_DAYS} días. No llega a ningún servidor hasta que te postulas.`,
  },
  {
    id: "postulacion",
    titulo: "Postulación (adopción, hogar de paso o apadrinamiento)",
    datos:
      "Nombre, WhatsApp, ciudad, tipo de vivienda (si es arrendada y si tienes permiso), si tienes mallas de seguridad, las respuestas del test, la versión de la autorización que aceptaste y una huella HMAC de tu WhatsApp y de tu conexión (IP) para frenar abusos.",
    finalidad:
      "Que la fundación que cuida al animal evalúe tu solicitud, te escriba por WhatsApp y haga el seguimiento si adoptas. Además, una verificación confidencial con el Escudo comunitario (sección 3).",
    donde: "En el servidor. Solo la ven la fundación que cuida al animal y los responsables (curaduría). Ninguna lista de personas es pública.",
  },
  {
    id: "cedula",
    titulo: "Cédula",
    datos: "El número de cédula de quien adopta.",
    finalidad: "Identificar a quien firma el acta de adopción y, si hay un caso comprobado de maltrato o abandono, registrarlo en el Escudo.",
    donde:
      "Va en el acta (el PDF que conservan las partes y la copia temporal del celular de la fundación). En el servidor nunca se guarda en texto: para el Escudo viaja por conexión segura y se guarda solo una huella HMAC calculada con un secreto (dato seudonimizado).",
  },
  {
    id: "fotos-tareas",
    titulo: "Fotos de las tareas de acompañamiento (3-3-3)",
    datos: "Las fotos y mensajes que envías en los días 3, 15, 30 y 90 después de adoptar.",
    finalidad: "Que la fundación confirme que el animal está bien y te oriente si lo necesitas.",
    donde:
      "Las envías tú por WhatsApp al chat de la fundación: no se suben a los servidores de Aleya. La fundación solo marca en su semáforo que recibió el hito, con una nota corta opcional.",
  },
  {
    id: "acta",
    titulo: "Acta de adopción",
    datos: "Nombre, cédula, dirección y firma táctil de quien adopta; nombre de quien entrega; datos del animal y los compromisos firmados.",
    finalidad: "Dejar constancia del acuerdo de adopción responsable (Ley 527 de 1999) y respaldar el seguimiento.",
    donde: `El PDF lo guardan las partes. Una copia queda en el celular de la fundación durante ${ACTA_TTL_DAYS} días. El servidor guarda solo el número del acta, su huella SHA-256, el nombre de quien firma y la fecha.`,
  },
  {
    id: "escudo",
    titulo: "Escudo comunitario",
    datos:
      "Huella HMAC del celular o de la cédula, el tipo de hecho, la ciudad, la organización y la persona que reporta, y la fecha. Nunca el número, ni nombres, ni descripciones.",
    finalidad: "Proteger a los animales de personas con reportes comprobados de maltrato, abandono o reproducción comercial.",
    donde: "En el servidor, en una zona privada sin acceso desde la aplicación. Detalle en la sección 3.",
  },
];

// ----------------------------------------------------------------------------
// 5. Conservación (tal como está implementada hoy)
// ----------------------------------------------------------------------------
export interface FilaConservacion {
  dato: string;
  donde: string;
  plazo: string;
}

export const CONSERVACION: FilaConservacion[] = [
  { dato: "Resultado del test (sin tu WhatsApp)", donde: "Tu celular", plazo: `${PROFILE_TTL_DAYS} días desde que haces el test, o antes si tocas "Borrar".` },
  {
    dato: "Solicitudes DESCARTADAS",
    donde: "Servidor",
    plazo: `Se borran ${RETENCION_SERVIDOR.descartadoDias} días después de su última actualización.`,
  },
  {
    dato: "Solicitudes que la fundación no gestionó (siguen en el semáforo)",
    donde: "Servidor",
    plazo: `Se borran ${RETENCION_SERVIDOR.filtroDias} días después de enviadas.`,
  },
  {
    dato: "Solicitudes en estado CONTACTADO o APROBADO",
    donde: "Servidor",
    plazo: "Hoy no se borran automáticamente: se conservan hasta que pidas su supresión (sección 7). Estamos definiendo un plazo.",
  },
  {
    dato: "Solicitudes con seguimiento 3-3-3 (y sus hitos)",
    donde: "Servidor",
    plazo: "No se borran automáticamente, porque respaldan el seguimiento del animal. Puedes pedir su supresión (sección 7).",
  },
  {
    dato: "Registro del acta (número, huella SHA-256, nombre de quien firma y fecha)",
    donde: "Servidor",
    plazo: "Sin vencimiento automático: es la prueba de la adopción.",
  },
  {
    dato: "Acta completa (con cédula y dirección)",
    donde: "En el celular de la fundación",
    plazo: `${ACTA_TTL_DAYS} días desde que se sella, o antes con "Borrar todo de este celular". El PDF lo conservan las partes.`,
  },
  { dato: "Huella del Escudo comunitario", donde: "Servidor (zona privada)", plazo: `${RETENCION_SERVIDOR.escudoAnios} años desde el reporte.` },
  {
    dato: "Bitácora de consultas al Escudo (quién consultó y si hubo coincidencia, sin el número)",
    donde: "Servidor (zona privada)",
    plazo: `${RETENCION_SERVIDOR.bitacoraEscudoDias} días.`,
  },
  {
    dato: "Registros antiabuso (huellas HMAC del WhatsApp y de la conexión)",
    donde: "Servidor (zona privada)",
    plazo: `${RETENCION_SERVIDOR.limitesDias} días.`,
  },
];

// ----------------------------------------------------------------------------
// 6. Derechos (Ley 1581, art. 8)
// ----------------------------------------------------------------------------
export const DERECHOS_ART8 = [
  { literal: "a", texto: "Conocer, actualizar y rectificar tus datos, por ejemplo si están incompletos, son inexactos o no autorizaste su uso." },
  { literal: "b", texto: "Pedir prueba de la autorización que diste." },
  { literal: "c", texto: "Saber, si lo preguntas, qué uso le hemos dado a tus datos." },
  {
    literal: "d",
    texto: "Presentar quejas ante la Superintendencia de Industria y Comercio (SIC), después de haber hecho tu consulta o reclamo ante nosotros.",
  },
  {
    literal: "e",
    texto: "Revocar la autorización o pedir que borremos tus datos, salvo que debamos conservarlos por una obligación legal o contractual.",
  },
  { literal: "f", texto: "Acceder gratis a tus datos." },
] as const;

// ----------------------------------------------------------------------------
// 7. Consultas y reclamos (Ley 1581, arts. 14 y 15)
// ----------------------------------------------------------------------------
export const CONSULTA_PASOS = [
  "Escríbenos al correo o al teléfono de la sección 1, con tu nombre, tu WhatsApp y lo que quieres saber. Si le escribes a la fundación, ella nos traslada tu mensaje.",
  `Te respondemos en máximo ${PLAZOS.consulta.dias} días hábiles desde que la recibimos. Si no alcanzamos, te avisamos antes de que venza el plazo, te explicamos por qué y te respondemos en máximo ${PLAZOS.consulta.prorroga} días hábiles más.`,
];

export const RECLAMO_PASOS = [
  "Si quieres corregir, actualizar o borrar tus datos, o crees que no cumplimos la ley, envía un reclamo con: tu nombre y documento, la descripción de lo que pasó, tu dirección o WhatsApp para responderte y los documentos que quieras aportar.",
  "Si falta algo, te lo pedimos en los 5 días siguientes. Si pasan 2 meses sin que lo completes, entenderemos que desististe.",
  'Cuando el reclamo esté completo, en máximo 2 días hábiles marcamos tus datos con la leyenda "reclamo en trámite".',
  `Te respondemos en máximo ${PLAZOS.reclamo.dias} días hábiles desde el día siguiente a recibirlo. Si no alcanzamos, te avisamos el motivo y la nueva fecha, que no pasará de ${PLAZOS.reclamo.prorroga} días hábiles más.`,
  "Pueden hacer consultas y reclamos tú, tus causahabientes o quien te represente (con poder o autorización).",
];

// ----------------------------------------------------------------------------
// Secciones con la norma que cumplen (el informe A4 usa esta misma tabla)
// ----------------------------------------------------------------------------
export interface Seccion {
  id: string;
  titulo: string;
  norma: string;
  parrafos?: string[];
}

export const RNBD =
  "Los responsables de estas bases de datos son personas naturales. Por eso no están obligados a inscribirlas en el Registro Nacional de Bases de Datos de la SIC: esa obligación es de las sociedades y entidades sin ánimo de lucro con activos superiores a 100.000 UVT y de las personas jurídicas de naturaleza pública (Decreto 090 de 2018). Esto no cambia ninguna otra obligación de esta política.";

export const SECCIONES: Seccion[] = [
  {
    id: "responsable",
    titulo: "1. Responsables del tratamiento",
    norma: "Ley 1581 de 2012, arts. 3 lit. e y 17 · Decreto 1074 de 2015, art. 2.2.2.25.3.1 num. 1 y 4",
    parrafos: [
      "Aleya es una iniciativa social que opera solo en Riohacha (La Guajira) y Armenia (Quindío). Sus responsables son las personas naturales que aparecen a continuación. Ellos atienden las consultas y reclamos sobre datos personales.",
    ],
  },
  {
    id: "tratamiento",
    titulo: "2. Qué datos tratamos, cómo y para qué",
    norma: "Ley 1581 de 2012, arts. 4 lit. b y 12 · Decreto 1074 de 2015, art. 2.2.2.25.3.1 num. 2",
    parrafos: ["Pedimos cada dato solo cuando lo necesitamos y únicamente para la finalidad descrita."],
  },
  {
    id: "escudo",
    titulo: "3. Escudo comunitario",
    norma: "Ley 1581 de 2012, arts. 4 lit. c, d y e, 8 y 12",
    parrafos: [
      "Solo una organización verificada que conserve evidencia de un hecho grave (maltrato, abandono, reproducción o venta, o un incumplimiento grave del acta) puede registrar un reporte. Se guarda solo la huella HMAC del número, nunca el número.",
      "Hoy cada fundación solo consulta y registra sus propios reportes: al postularte, tu número se compara solo con los reportes de la fundación que cuida al animal. El cruce entre organizaciones está en revisión legal y no está activo.",
      "La autorización que das al postularte incluye la verificación con reportes de otras organizaciones aliadas. Mientras esa revisión no termine, no la hacemos.",
      "Si tu solicitud coincide con un reporte, la fundación debe verificar en persona antes de decidir. Puedes preguntar si existe un reporte sobre ti y pedir que se corrija o se borre por el canal de la sección 7: lo revisamos con la fundación que lo registró. Los reportes vencen a los 5 años.",
    ],
  },
  {
    id: "encargados",
    titulo: "4. Quién más interviene",
    norma: "Ley 1581 de 2012, arts. 3 lit. d, 25 y 26 · Decreto 1074 de 2015, art. 2.2.2.25.5.2",
    parrafos: [
      "Las fundaciones aliadas ven las solicitudes de sus animales para evaluarlas y conversar contigo, y responden por el uso que hagan de ellas.",
      "La base de datos está en Supabase y la aplicación se publica con AWS Amplify. Son proveedores de nube con servidores que pueden estar fuera de Colombia (por ejemplo, en Estados Unidos) y tratan los datos por cuenta de los responsables.",
      "Las conversaciones por WhatsApp se rigen además por las condiciones de ese servicio.",
    ],
  },
  {
    id: "conservacion",
    titulo: "5. Cuánto tiempo guardamos los datos",
    norma: "Ley 1581 de 2012, art. 4 lit. a · Decreto 1074 de 2015, art. 2.2.2.25.2.8",
    parrafos: ["Estos son los plazos que el sistema aplica hoy. El borrado automático se ejecuta de forma periódica en el servidor."],
  },
  {
    id: "derechos",
    titulo: "6. Tus derechos",
    norma: "Ley 1581 de 2012, art. 8 · Decreto 1074 de 2015, art. 2.2.2.25.3.1 num. 3",
  },
  {
    id: "consultas-reclamos",
    titulo: "7. Cómo consultar o reclamar",
    norma: "Ley 1581 de 2012, arts. 14, 15 y 16 · Decreto 1074 de 2015, arts. 2.2.2.25.3.1 num. 4 y 5 y 2.2.2.25.4.1",
  },
  {
    id: "seguridad",
    titulo: "8. Seguridad",
    norma: "Ley 1581 de 2012, arts. 4 lit. g y 17 lit. d",
    parrafos: [
      "Las solicitudes solo las puede leer la fundación que cuida al animal (seguridad a nivel de fila en la base de datos). Los secretos del Escudo y las huellas viven en una zona privada que la aplicación no puede leer. Ninguna lista de personas es pública.",
    ],
  },
  {
    id: "menores",
    titulo: "9. Personas menores de edad",
    norma: "Ley 1581 de 2012, art. 7 · Decreto 1074 de 2015, art. 2.2.2.25.2.9",
    parrafos: [
      "Para postularte debes declarar que eres mayor de 18 años: quien adopta firma el acta y responde por el animal. Si eres menor, pídele a un adulto de tu casa que se postule. Si sabemos que una solicitud la envió un menor, la borramos.",
    ],
  },
  {
    id: "rnbd",
    titulo: "10. Registro Nacional de Bases de Datos",
    norma: "Decreto 1074 de 2015, art. 2.2.2.26.1.2, modificado por el Decreto 090 de 2018",
    parrafos: [RNBD],
  },
  {
    id: "vigencia",
    titulo: "11. Vigencia y versión",
    norma: "Decreto 1074 de 2015, arts. 2.2.2.25.3.1 num. 6 y 2.2.2.25.2.2",
    parrafos: [
      `Esta política (${POLITICA_VERSION}) rige desde el ${POLITICA_VIGENCIA}. Las bases de datos estarán vigentes mientras Aleya opere, con los plazos de la sección 5. Si cambiamos algo de fondo, publicaremos la nueva versión aquí y, si hace falta, te pediremos una nueva autorización.`,
    ],
  },
];

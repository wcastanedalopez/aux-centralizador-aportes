/**
 * CÁPSULAS PSICOEDUCATIVAS DE LA REGLA 3-3-3 (post-adopción).
 * Zona segura para la Psicóloga: este es SU contenido clínico. Ajusta el
 * lenguaje según lo que escuches de adoptantes en Riohacha y Armenia.
 */
import type { City } from "@/config/brand";
import type { FollowupMilestone } from "@/lib/types";

export interface Milestone {
  id: FollowupMilestone;
  day: number;
  title: string;
  phase: string;
  normal: string[];
  advice: string;
  redFlags: string[];
  evidence: string;
  cityTip: Record<City, string>;
}

export const MILESTONES_333: Milestone[] = [
  {
    id: "DIA_3",
    day: 3,
    title: "Día 3 · Descompresión",
    phase: "Las primeras 72 horas: todo es nuevo y da miedo",
    normal: [
      "Duerme mucho o se esconde debajo de muebles.",
      "Come poco las primeras 24 horas.",
      "Algún accidente de orina por nervios.",
    ],
    advice:
      "No es rechazo hacia ti: está procesando un cambio enorme de olores, ruidos y personas. Dale un rincón tranquilo, rutina predecible y cero visitas por ahora. No lo regañes por accidentes: limpia sin comentarios y llévalo a su lugar después de comer y al despertar.",
    redFlags: ["No toma agua en 24 horas", "Vómito o diarrea con sangre", "Decaimiento extremo"],
    evidence: "Foto de su rincón de descanso.",
    cityTip: {
      Riohacha: "Con el calor, agua fresca en dos puntos de la casa y paseos solo antes de las 9 a.m. o después de las 5 p.m.",
      Armenia: "Si llueve, juegos de olfato dentro de casa reemplazan el paseo largo: cansan la mente sin mojarse.",
    },
  },
  {
    id: "DIA_15",
    day: 15,
    title: "Día 15 · Aprendiendo la rutina",
    phase: "Las 3 semanas críticas: aquí ocurren la mayoría de devoluciones",
    normal: [
      "Ya reconoce tus horarios y te espera.",
      "Prueba límites: muerde objetos o pide atención ladrando o maullando.",
      "Más energía y ganas de explorar.",
    ],
    advice:
      "Si sientes cansancio o frustración, es el “bajón post-adopción” y le pasa a muchas familias: es temporal. Premia lo que hace bien (comida, caricias, voz alegre) e ignora lo que no quieres que repita. Dale juguetes permitidos para morder. Si piensas en devolverlo, escríbenos ANTES: casi siempre hay una solución sencilla.",
    redFlags: ["Gruñidos o mordidas a personas", "Destrozos solo cuando queda solo (ansiedad por separación)"],
    evidence: "Foto o video en paseo o jugando.",
    cityTip: {
      Riohacha: "Revisa garrapatas cada noche (orejas, entre los dedos, axilas). La Ehrlichia empieza con decaimiento y fiebre.",
      Armenia: "En apartamento, revisa que las mallas no tengan huecos: a esta altura ya explora ventanas y balcones.",
    },
  },
  {
    id: "DIA_30",
    day: 30,
    title: "Día 30 · Vínculo y prevención",
    phase: "Un mes en familia",
    normal: ["Te recibe con alegría y duerme profundo y relajado.", "Hábitos de baño y comida casi estables."],
    advice:
      "Es el momento de la primera revisión veterinaria en tu ciudad y de renovar el antipulgas/antigarrapatas. Si el acta tiene plazo de esterilización, agenda la cita ya.",
    redFlags: ["Pérdida de peso", "Tos persistente", "Picazón intensa o caída de pelo"],
    evidence: "Foto actual y soporte del antipulgas o de la cita veterinaria.",
    cityTip: {
      Riohacha: "Pregunta en tu veterinaria por jornadas de esterilización a bajo costo: suelen anunciarse por WhatsApp.",
      Armenia: "Las noches frías afectan a perros senior y de pelo corto: una manta en su cama hace la diferencia.",
    },
  },
  {
    id: "DIA_90",
    day: 90,
    title: "Día 90 · Graduación",
    phase: "3 meses: ya sabe que este es su hogar para siempre",
    normal: ["Apego seguro y predecible con toda la familia.", "Confía en la rutina y se recupera rápido de los sustos."],
    advice:
      "¡Lo lograron! Con este último reporte (y el certificado de esterilización si aplicaba) se cierra el seguimiento obligatorio. Tu historia puede inspirar a otra familia: si quieres, la fundación puede compartirla.",
    redFlags: ["Cualquier cambio brusco de conducta o apetito: consulta al veterinario"],
    evidence: "Foto de graduación (y certificado de esterilización si aplica).",
    cityTip: {
      Riohacha: "Cuenta tu experiencia en los grupos de WhatsApp de tu barrio: así encontramos las próximas familias.",
      Armenia: "Pide a tu veterinaria que pegue nuestro afiche con el código del test: es la forma más eficaz de llegar a nuevas familias.",
    },
  },
];

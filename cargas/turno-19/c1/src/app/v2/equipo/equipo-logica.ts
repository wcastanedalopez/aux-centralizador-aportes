/**
 * LÓGICA PURA de la zona del equipo V2 (S7 · D4): menú por rol, aterrizaje, textos de Hoy y del Escudo.
 * La interfaz oculta; la base de datos impide (HANDOFF §11). El menú muestra SOLO lo del rol, y las rutas
 * son las de la V1 (D-019): /panel, /publicar, /contrato y /escudo. No se crea ninguna ruta nueva.
 */
import { organizacionVerificada } from "@/lib/acceso-equipo";
import { CITY_INFO, type City } from "@/config/brand";
import { RETENCION_SERVIDOR } from "@/data/politica-privacidad";
import type { AlertSeverity } from "@/lib/security-shield";
import type { Membership } from "@/lib/types";
import type { EnlaceNav } from "@/ui/v2/navegacion";
import { ClipboardText, HouseLine, Plus, ShieldCheck } from "@/ui/v2/iconos/phosphor";

export interface ContextoMenuEquipo {
  membership: Membership;
  /** pathname actual */
  ruta: string;
  /** location.hash actual ("#solicitudes" marca "Solicitudes" dentro de /panel) */
  hash: string;
  /** Solicitudes nuevas reales (contador del menú). */
  nuevas: number;
}

function actual(c: ContextoMenuEquipo) {
  const ruta = c.ruta.length > 1 ? c.ruta.replace(/\/+$/, "") : c.ruta;
  return {
    hoy: ruta === "/panel" && c.hash !== "#solicitudes",
    solicitudes: (ruta === "/panel" && c.hash === "#solicitudes") || ruta === "/contrato",
    publicar: ruta === "/publicar",
    escudo: ruta === "/escudo",
  };
}

/** D-029 · Menú: Hoy · Solicitudes · Publicar · Escudo. Sin Escudo si la organización está pendiente. */
export function enlacesEquipo(c: ContextoMenuEquipo): EnlaceNav[] {
  const a = actual(c);
  const enlaces: EnlaceNav[] = [
    { a: "/panel", etiqueta: "Hoy", icono: HouseLine, actual: a.hoy },
    { a: "/panel#solicitudes", etiqueta: "Solicitudes", icono: ClipboardText, actual: a.solicitudes, contador: c.nuevas > 0 ? c.nuevas : undefined },
    { a: "/publicar", etiqueta: "Publicar", icono: Plus, actual: a.publicar },
  ];
  if (organizacionVerificada(c.membership)) enlaces.push({ a: "/escudo", etiqueta: "Escudo", icono: ShieldCheck, actual: a.escudo });
  return enlaces;
}

/** Celular: los mismos ítems; "Publicar" es el botón destacado (durazno). */
export function enlacesMovilEquipo(c: ContextoMenuEquipo): EnlaceNav[] {
  return enlacesEquipo(c).map((e) => (e.a === "/publicar" ? { ...e, destacado: true, ariaLabel: "Publicar un animal" } : e));
}

/** Tras ingresar, todos los roles de hoy aterrizan en Hoy (/panel); la organización pendiente lo ve con su aviso. */
export function aterrizajeEquipo(_m: Membership): "/panel" {
  return "/panel";
}

export interface AvisoVerificacion {
  titulo: string;
  detalle: string;
  escudo: string;
}

/** Aviso de la variante "Organización pendiente" (FundacionMovilV4). Solo para editores de organizaciones sin verificar. */
export function avisoVerificacion(m: Membership): AvisoVerificacion | null {
  if (organizacionVerificada(m)) return null;
  return {
    titulo: "Tu fundación está en verificación.",
    detalle: "Puedes publicar, pero tus animales no salen en el catálogo hasta que curaduría te verifique.",
    escudo: "Mientras verificamos tu fundación, el Escudo no está disponible.",
  };
}

export function etiquetaRol(m: Membership): string {
  return m.role === "ORG_EDITOR" ? "Fundación" : m.role === "CURADOR" ? "Curaduría" : "Administración";
}

/** La membresía no trae nombre (PLAN §4.3, D-048): se saluda con el correo; en la demo, con la organización. */
export function saludoHoy(m: Membership): string {
  const quien = m.email ?? m.orgName;
  return quien ? `Hola, ${quien}` : "Hola";
}

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function fechaLarga(d: Date): string {
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

function inicioDelDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "Hace 5 min" · "Hace 2 h" · "Ayer" · "Jue" (últimos 6 días) · "1 nov". */
export function haceTiempo(iso: string, ahora: Date = new Date()): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const minutos = Math.floor((ahora.getTime() - t.getTime()) / 60_000);
  if (minutos < 1) return "Ahora";
  if (minutos < 60) return `Hace ${minutos} min`;
  const dias = Math.round((inicioDelDia(ahora) - inicioDelDia(t)) / 86_400_000);
  if (dias <= 0) return `Hace ${Math.floor(minutos / 60)} h`;
  if (dias === 1) return "Ayer";
  if (dias <= 6) return DIAS_CORTOS[t.getDay()]!;
  return `${t.getDate()} ${MESES[t.getMonth()]!.slice(0, 3)}`;
}

/** '2026-08' → 'agosto de 2026'. Lo que no tenga ese formato se muestra tal cual. */
export function mesLargo(aaaaMm: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(aaaaMm);
  const nombre = m ? MESES[Number(m[2]) - 1] : undefined;
  return m && nombre ? `${nombre} de ${m[1]}` : aaaaMm;
}

export interface TextosEscudo {
  intro: string;
  /** Solo con alcance PROPIO (texto del HANDOFF). */
  alcance: string | null;
  detalleAlcance: string | null;
  /** Solo con COMPARTIDO (demo): el aviso de la V1. */
  enRevisionLegal: string | null;
  limite: string;
  proteccion: string;
  sinTextoLibre: string;
  retencion: string;
}

/**
 * D-026 · Textos según el alcance REAL (PROPIO o COMPARTIDO). Con PROPIO, el del HANDOFF; con COMPARTIDO, el de la V1
 * (el del HANDOFF sería falso). "La persona no ve el motivo…" NO se muestra: choca con la política de privacidad
 * (la persona puede preguntar) → PENDIENTE VALIDACIÓN LEGAL. La retención sale de RETENCION_SERVIDOR.
 */
export function textosEscudo(compartido: boolean): TextosEscudo {
  return {
    intro: compartido
      ? "Verifica si un contacto tiene un reporte grave de alguna organización aliada."
      : "Antes de entregar un animal, consulta si hay un reporte. Un reporte informa; la decisión sigue siendo de tu equipo.",
    alcance: compartido ? null : "Ves solo los reportes de tu fundación.",
    detalleAlcance: compartido ? null : "Compartir reportes entre fundaciones está apagado mientras se valida su base legal.",
    enRevisionLegal: compartido ? "Función en revisión legal: en esta demo con datos ficticios el Escudo cruza reportes entre organizaciones." : null,
    limite: "Hasta 20 consultas por hora · cada consulta queda en la bitácora",
    proteccion: "La cédula o el celular se seudonimizan en el servidor. No se guardan en texto plano.",
    sinTextoLibre: "Solo hechos verificados y documentados por tu organización. No se guardan nombres ni descripciones libres.",
    retencion: `La huella del reporte se conserva ${RETENCION_SERVIDOR.escudoAnios} años; la bitácora de consultas, ${RETENCION_SERVIDOR.bitacoraEscudoDias} días.`,
  };
}

/** "Ver ejemplo con reporte" solo existe con VITE_DATOS_FICTICIOS=1 (HANDOFF §9). */
export function ejemploEscudoVisible(env: { VITE_DATOS_FICTICIOS?: string }): boolean {
  return env.VITE_DATOS_FICTICIOS?.trim() === "1";
}

/** Ejemplo ESTÁTICO (no llama a la RPC: no gasta el cupo ni simula una respuesta del servidor). Datos ficticios. */
export const EJEMPLO_ESCUDO: { severidad: AlertSeverity; ciudad: "Riohacha" | "Armenia"; mes: string } = {
  severidad: "ALTA_MALTRATO_ABANDONO",
  ciudad: "Riohacha",
  mes: "2026-08",
};

/** "Riohacha (La Guajira)": la ciudad con su departamento, sin el emoji de la V1 (la V2 solo usa íconos Phosphor). */
export function ciudadTexto(ciudad: City): string {
  return `${CITY_INFO[ciudad].label} (${CITY_INFO[ciudad].department})`;
}

/**
 * A4 · CUM-01 / CUM-03 (texto): la política de /privacidad debe tener los elementos
 * del art. 2.2.2.25.3.1 del Decreto 1074 de 2015 y los tiempos de conservación
 * deben ser los que REALMENTE están implementados (no los deseados).
 * Si alguien cambia un plazo en el código o en una migración, esta prueba falla
 * hasta que la política diga lo mismo.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ACTA_TTL_DAYS, PROFILE_TTL_DAYS } from "@/lib/retencion-dispositivo";
import {
  CONSERVACION,
  CONSULTA_PASOS,
  DERECHOS_ART8,
  PLAZOS,
  POLITICA_VERSION,
  POLITICA_VIGENCIA,
  RECLAMO_PASOS,
  RETENCION_SERVIDOR,
  RNBD,
  SECCIONES,
  TRATAMIENTOS,
  contactoResponsable,
} from "./politica-privacidad";

const MIG_DIR = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));
const MIGRACIONES = readdirSync(MIG_DIR).filter((f) => f.endsWith(".sql")).sort();
const sql = (f: string) => readFileSync(MIG_DIR + f, "utf8");

/** Cuerpo de la ÚLTIMA definición de private.purge_expired_data() en las migraciones. */
function ultimaPurga(): string {
  let cuerpo = "";
  for (const f of MIGRACIONES) {
    const m = sql(f).match(/function private\.purge_expired_data\(\)[\s\S]*?\$\$([\s\S]*?)\$\$/);
    if (m) cuerpo = m[1]!;
  }
  return cuerpo;
}
function intervaloDias(cuerpo: string, antesDe: RegExp): number {
  const linea = cuerpo.split(/;\s*/).find((s) => antesDe.test(s));
  const m = linea?.match(/interval '(\d+) days'/);
  if (!m) throw new Error(`No encontré el intervalo para ${antesDe}`);
  return Number(m[1]);
}
const todoElTexto = JSON.stringify({ SECCIONES, TRATAMIENTOS, CONSERVACION, DERECHOS_ART8, PLAZOS, RNBD, CONSULTA_PASOS, RECLAMO_PASOS });

describe("Política de tratamiento · contenido mínimo (Decreto 1074 de 2015, art. 2.2.2.25.3.1)", () => {
  it("tiene las secciones obligatorias", () => {
    const ids = SECCIONES.map((s) => s.id);
    for (const id of ["responsable", "tratamiento", "derechos", "consultas-reclamos", "conservacion", "escudo", "encargados", "rnbd", "vigencia"]) {
      expect(ids).toContain(id);
    }
    for (const s of SECCIONES) expect(s.norma.length).toBeGreaterThan(5);
  });
  it("el contacto del responsable incluye nombres, ciudad, dirección, correo y teléfono", () => {
    const etiquetas = contactoResponsable().map((c) => c.campo);
    expect(etiquetas).toEqual(["NOMBRES", "CIUDAD", "DIRECCION", "CORREO", "TELEFONO"]);
  });
  it("describe tratamiento y finalidad por tipo de dato", () => {
    const ids = TRATAMIENTOS.map((t) => t.id);
    expect(ids).toEqual(["test", "postulacion", "cedula", "fotos-tareas", "acta", "escudo"]);
    for (const t of TRATAMIENTOS) {
      expect(t.datos.length).toBeGreaterThan(10);
      expect(t.finalidad.length).toBeGreaterThan(10);
      expect(t.donde.length).toBeGreaterThan(5);
    }
  });
  it("la cédula se describe como seudonimizada (HMAC), nunca como 'cifrada'", () => {
    const cedula = JSON.stringify(TRATAMIENTOS.find((t) => t.id === "cedula"));
    expect(cedula).toMatch(/HMAC/);
    expect(cedula).not.toMatch(/cifrad/i);
    // En ninguna parte de la política: la cédula se seudonimiza (HMAC), no se cifra.
    expect(todoElTexto).not.toMatch(/cifrad/i);
  });
  it("las fotos de tareas no se suben al servidor", () => {
    expect(JSON.stringify(TRATAMIENTOS.find((t) => t.id === "fotos-tareas"))).toMatch(/no se suben/i);
  });
  it("lista los 6 derechos del art. 8 de la Ley 1581 (literales a–f)", () => {
    expect(DERECHOS_ART8.map((d) => d.literal)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
  it("consultas en 10 días hábiles (+5) y reclamos en 15 días hábiles (+8)", () => {
    expect(PLAZOS.consulta).toEqual({ dias: 10, prorroga: 5 });
    expect(PLAZOS.reclamo).toEqual({ dias: 15, prorroga: 8 });
    expect(CONSULTA_PASOS.join(" ")).toMatch(/10 días hábiles[\s\S]*5 días hábiles más/);
    expect(RECLAMO_PASOS.join(" ")).toMatch(/15 días hábiles[\s\S]*8 días hábiles más/);
    expect(RECLAMO_PASOS.join(" ")).toMatch(/reclamo en trámite/);
  });
  it("RNBD: no aplica a personas naturales (Decreto 090 de 2018)", () => {
    expect(RNBD).toMatch(/Decreto 090 de 2018/);
    expect(RNBD).toMatch(/personas naturales/);
  });
  it("tiene versión y fecha de vigencia", () => {
    expect(POLITICA_VERSION).toMatch(/^politica-datos-v\d+-\d{4}-\d{2}$/);
    expect(POLITICA_VIGENCIA).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("Conservación: la política dice lo que el código hace", () => {
  const purga = ultimaPurga();
  it("los plazos del servidor coinciden con la última purge_expired_data()", () => {
    expect(intervaloDias(purga, /'DESCARTADO'/)).toBe(RETENCION_SERVIDOR.descartadoDias);
    expect(intervaloDias(purga, /'FILTRO_ROJO'/)).toBe(RETENCION_SERVIDOR.filtroDias);
    expect(intervaloDias(purga, /rate_limit_events/)).toBe(RETENCION_SERVIDOR.limitesDias);
    expect(intervaloDias(purga, /shield_query_log/)).toBe(RETENCION_SERVIDOR.bitacoraEscudoDias);
  });
  it("la purga NO toca CONTACTADO ni APROBADO, y la política lo dice", () => {
    expect(purga).not.toMatch(/CONTACTADO|APROBADO/);
    const fila = CONSERVACION.find((c) => /CONTACTADO/.test(c.dato));
    expect(fila?.dato).toMatch(/APROBADO/);
    expect(fila?.plazo).toMatch(/no se borran automáticamente/i);
  });
  it("la huella del Escudo vence a los 5 años, como en la tabla", () => {
    expect(sql(MIGRACIONES[0]!)).toMatch(/expires_at\s+timestamptz not null default \(now\(\) \+ interval '5 years'\)/);
    expect(RETENCION_SERVIDOR.escudoAnios).toBe(5);
  });
  it("perfil del test (30 días) y acta en el celular de la fundación (90 días) salen de las constantes reales", () => {
    const textos = CONSERVACION.map((c) => `${c.dato} · ${c.donde} · ${c.plazo}`).join("\n");
    expect(textos).toMatch(new RegExp(`${PROFILE_TTL_DAYS} días`));
    expect(textos).toMatch(new RegExp(`celular de la fundación[^\\n]*${ACTA_TTL_DAYS} días`));
    for (const v of Object.values(RETENCION_SERVIDOR)) expect(textos).toMatch(new RegExp(`\\b${v}\\b`));
  });
});

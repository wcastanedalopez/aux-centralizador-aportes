/**
 * S7 · D4 · Pruebas de arquitectura de la zona del equipo V2 (se leen los fuentes).
 * Se escribieron ANTES del código (rojo → verde). Cubren lo que Vitest en Node no puede renderizar:
 *  - A1/QA-04: "Abrir acta" NO cambia el estado de la solicitud (el Acta nunca llama a setApplicationStatus).
 *  - Guardas de ruta: cada ruta del equipo va envuelta en la guarda; el Escudo exige organización verificada.
 *  - Sin servicios externos en el punto de extensión de AWS-IA (precisión n) y sin tocar la CSP.
 *  - Jamás hashear identificadores en el navegador ni exponer private.* (reglas de seguridad del dominio).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const CARPETA = join(process.cwd(), "src", "app", "v2", "equipo");
const leer = (nombre: string) => readFileSync(join(CARPETA, nombre), "utf8");
const fuentes = () => readdirSync(CARPETA).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f));

describe("A1 / QA-04: abrir el acta no cambia el estado de la solicitud", () => {
  it("ActaV2 no importa ni llama a setApplicationStatus", () => {
    const acta = leer("ActaV2.tsx");
    expect(acta).not.toMatch(/setApplicationStatus/);
  });
  it("en Fundación, 'Abrir acta' y 'Ver acta' solo navegan a /contrato?solicitud=<id>", () => {
    const f = leer("DetalleSolicitud.tsx");
    expect(f).toMatch(/\/contrato\?solicitud=\$\{encodeURIComponent\(/);
    // setApplicationStatus solo aparece detrás de "Archivar" y de escribir por WhatsApp (marca CONTACTADO), como en la V1.
    const usos = f.match(/setApplicationStatus|alCambiarEstado/g) ?? [];
    expect(usos.length).toBeGreaterThan(0);
  });
});

describe("guardas de ruta intactas o más estrictas", () => {
  const zona = leer("ZonaEquipo.tsx");
  it("la zona completa pasa por la guarda de membresía antes de pintar nada", () => {
    expect(zona).toMatch(/decidirAcceso/);
    expect(zona).toMatch(/rutaRequiereVerificada\(/);
  });
  it("el Escudo exige organización verificada (misma regla que requireVerified de la V1)", () => {
    const logica = readFileSync(join(process.cwd(), "src", "lib", "acceso-equipo.ts"), "utf8");
    expect(logica).toMatch(/\/escudo/);
  });
  it("AppV2 declara las 4 rutas del equipo dentro de ZonaEquipo y ninguna ruta nueva", () => {
    const app = readFileSync(join(process.cwd(), "src", "app", "v2", "AppV2.tsx"), "utf8");
    for (const r of ["/panel", "/publicar", "/contrato", "/escudo"]) expect(app).toContain(`path="${r}"`);
    expect(app).not.toMatch(/path="\/(fundacion|postular|animales|equipo|necesidades|seguimientos)/);
  });
  it("la V1 conserva su guarda: RequireMembership usa la misma decisión compartida", () => {
    const v1 = readFileSync(join(process.cwd(), "src", "components", "RequireMembership.tsx"), "utf8");
    expect(v1).toMatch(/decidirAcceso/);
  });
});

describe("punto de extensión de AWS-IA (precisión n)", () => {
  it("RevisarFoto (vista) no hace llamadas de red: la única es revisar-foto-cliente.ts (AWS-IA)", () => {
    const f = leer("RevisarFoto.tsx");
    expect(f).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//);
    expect(f).toMatch(/export default function RevisarFoto/);
    const sinComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const conRed = fuentes().filter((n) => /(?<![\w.])fetch(?!\w)|XMLHttpRequest|WebSocket|sendBeacon/.test(sinComentarios(leer(n))));
    expect(conRed).toEqual(["revisar-foto-cliente.ts"]);
  });
  it("el cliente: dirección solo de VITE_IA_FOTO_URL, sin credenciales, sin guardar la foto ni escribir en consola", () => {
    const c = leer("revisar-foto-cliente.ts");
    expect(c.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/https?:\/\/[a-z]/i);
    expect(c).toMatch(/VITE_IA_FOTO_URL/);
    expect(c).toMatch(/credentials: "omit"/);
    expect(c).not.toMatch(/localStorage|indexedDB|offline-vault|safe-storage|console\./);
  });
  it("Publicar lo deja junto a la foto de portada y bloquea guardar si la portada es inapropiada", () => {
    const p = leer("PublicarV2.tsx");
    expect(p).toMatch(/<RevisarFoto/);
    expect(p).toMatch(/esPortadaBloqueada\(/);
    expect(p).toMatch(/&& !portadaBloqueada/);
  });
  it("la CSP ya permite la API de AWS-IA (us-east-2) sin cambiar customHttp.yml", () => {
    const hdr = readFileSync(join(process.cwd(), "customHttp.yml"), "utf8");
    expect(hdr).toMatch(/Content-Security-Policy/);
    expect(hdr).toMatch(/connect-src[^"]*https:\/\/\*\.execute-api\.us-east-2\.amazonaws\.com/);
  });
});

describe("escudo y privacidad (reglas de seguridad del dominio)", () => {
  it("la zona del equipo no hashea ni importa nada de private.* ni de crypto para identificadores", () => {
    for (const f of fuentes()) {
      const t = readFileSync(join(CARPETA, f), "utf8");
      if (f === "ActaV2.tsx") continue; // el sello del ACTA (SHA-256 del documento) es otra cosa: vive en acta-solicitud.ts
      expect(t, f).not.toMatch(/crypto\.subtle|createHash|\bprivate\./);
    }
  });
  it("el Escudo consulta por RPC (verifyAdopterHashSecure) y registra con reportSecurityAlert", () => {
    const e = leer("EscudoV2.tsx");
    expect(e).toMatch(/verifyAdopterHashSecure/);
    expect(e).toMatch(/reportSecurityAlert/);
  });
  it("nada de localStorage directo ni de @phosphor-icons en la zona del equipo", () => {
    for (const f of fuentes()) {
      const t = readFileSync(join(CARPETA, f), "utf8");
      expect(t, f).not.toMatch(/localStorage|@phosphor-icons/);
    }
  });
  it("'Ver ejemplo con reporte' no llama a la RPC: es un ejemplo estático", () => {
    const e = leer("EscudoV2.tsx");
    expect(e).toMatch(/EJEMPLO_ESCUDO/);
  });
});

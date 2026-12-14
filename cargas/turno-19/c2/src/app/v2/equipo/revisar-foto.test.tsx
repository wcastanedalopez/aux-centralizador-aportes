/** S7 · D4 · Punto de extensión "Revisar foto" para la sesión AWS-IA (precisión n): vacío, sin red, estable. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RevisarFoto, { REVISAR_FOTO_ACTIVO } from "./RevisarFoto";

describe("RevisarFoto", () => {
  it("hoy no pinta nada (el botón 'Revisar foto' llega con AWS-IA)", () => {
    expect(renderToStaticMarkup(<RevisarFoto foto={null} />)).toBe("");
    expect(renderToStaticMarkup(<RevisarFoto foto={{ nombre: "coco.webp", kb: 30 }} />)).toBe("");
  });
  it("la bandera interna está apagada: nada la enciende sin una decisión de AWS-IA", () => {
    expect(REVISAR_FOTO_ACTIVO).toBe(false);
  });
});

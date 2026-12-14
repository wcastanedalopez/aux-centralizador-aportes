/**
 * A4 · CUM-02: con VITE_ESCUDO_COMPARTIDO apagado (por defecto), cada fundación
 * solo consulta sus propios reportes. El Modo Demo lo imita: el celular
 * 300 000 0001 tiene un reporte de OTRA organización y la cédula 1000000001
 * uno de la PROPIA.
 */
import { describe, expect, it } from "vitest";
import { reportSecurityAlert, verifyAdopterHashSecure } from "./security-shield";

describe("Escudo en Modo Demo", () => {
  it("sin compartir, el reporte de otra organización NO aparece", async () => {
    const r = await verifyAdopterHashSecure("300 000 0001", "TEL", { compartido: false });
    expect(r.flagged).toBe(false);
    expect(r.alcance).toBe("PROPIO");
  });
  it("sin compartir, el reporte de la propia organización sí aparece", async () => {
    const r = await verifyAdopterHashSecure("1000000001", "CC", { compartido: false });
    expect(r.flagged).toBe(true);
    expect(r.severity).toBe("ALTA_MALTRATO_ABANDONO");
  });
  it("compartido (solo demo), aparecen ambos", async () => {
    const a = await verifyAdopterHashSecure("3000000001", "TEL", { compartido: true });
    const b = await verifyAdopterHashSecure("1000000001", "CC", { compartido: true });
    expect(a.flagged && b.flagged).toBe(true);
    expect(a.alcance).toBe("COMPARTIDO");
  });
  it("lo que se registra en la sesión cuenta como reporte propio", async () => {
    await reportSecurityAlert({ raw: "300 000 0777", type: "TEL", severity: "MEDIA_INCUMPLIMIENTO_SEGUIMIENTO", applicationId: null });
    const r = await verifyAdopterHashSecure("3000000777", "TEL", { compartido: false });
    expect(r.flagged).toBe(true);
  });
});

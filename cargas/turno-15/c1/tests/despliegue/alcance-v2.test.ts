/**
 * S4 · D1 · D-039: la hoja V2 no pisa utilidades de la V1 (solo aplica dentro de [data-tema]).
 */
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { ALCANCE, alcanceV2, conAlcance } from "../../scripts/alcance-v2.mjs";

const procesar = (css: string, from: string) => postcss([alcanceV2()]).process(css, { from }).css;

describe("conAlcance", () => {
  it("agrega el alcance al final del selector", () => {
    expect(conAlcance(".hidden")).toBe(`.hidden${ALCANCE}`);
    expect(conAlcance(".lg\\:flex")).toBe(`.lg\\:flex${ALCANCE}`);
  });
  it("antes de un pseudo-elemento, sin confundir dos puntos escapados", () => {
    expect(conAlcance(".placeholder\\:text-texto-3::placeholder")).toBe(`.placeholder\\:text-texto-3${ALCANCE}::placeholder`);
    expect(conAlcance(".before\\:absolute::before")).toBe(`.before\\:absolute${ALCANCE}::before`);
  });
  it("no toca reglas anidadas (&) ni repite el alcance", () => {
    expect(conAlcance("&:hover")).toBe("&:hover");
    expect(conAlcance(`.x${ALCANCE}`)).toBe(`.x${ALCANCE}`);
  });
});

describe("plugin de PostCSS", () => {
  const css = "@layer theme{:root{--color-tinta:#16252a}}@layer base{[data-tema]{color:red}}@layer utilities{.hidden{display:none}.md\\:flex{@media (width>=48rem){display:flex}}@keyframes a{from{opacity:0}}}";
  it("en v2.css solo cambia las utilidades (no el tema, la base ni los keyframes)", () => {
    const r = procesar(css, "C:/ALEYA/proyecto_aleya/src/ui/v2/estilos/v2.css");
    expect(r).toContain(`.hidden${ALCANCE}{display:none}`);
    expect(r).toContain(`.md\\:flex${ALCANCE}{@media`);
    expect(r).toContain(":root{--color-tinta");
    expect(r).toContain("[data-tema]{color:red}");
    expect(r).toContain("@keyframes a{from{opacity:0}}");
  });
  it("la hoja de la V1 (index.css) no cambia", () => {
    expect(procesar(css, "C:/ALEYA/proyecto_aleya/src/styles/index.css")).toBe(css);
  });
});

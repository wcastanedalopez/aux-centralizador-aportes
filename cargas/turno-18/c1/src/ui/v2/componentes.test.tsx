/**
 * S4 · D1 · Componentes de la V2: render, accesibilidad y estados (HANDOFF §7).
 * Vitest corre en Node: se renderiza a HTML con react-dom/server y se revisa el marcado.
 * La interacción real (teclado, Esc, foco, axe día/noche) la cubre la spec de Playwright
 * tests/smoke/specs/09-galeria-v2.spec.ts sobre la galería /__v2.
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import Icono from "./Icono";
import { ClipboardText, HouseLine, PawPrint, Plus, X } from "./iconos/phosphor";
import Button, { BotonEnlace } from "./Button";
import Field from "./Field";
import ChoiceList from "./ChoiceList";
import Card from "./Card";
import Chip, { ChipFiltro, ChipSemaforo } from "./Chip";
import Dialogo from "./Dialogo";
import ListenButton from "./ListenButton";
import Skeleton from "./Skeleton";
import AnilloAfinidad from "./AnilloAfinidad";
import EstadoConexion from "./EstadoConexion";
import Interruptor from "./Interruptor";
import ProgresoTest from "./ProgresoTest";
import CaminoACasa from "./CaminoACasa";
import HistoriasDeHogar from "./HistoriasDeHogar";
import { BottomNav, TopBar, type EnlaceNav } from "./navegacion";
import { PublicShell, TeamShell } from "./shells";
import { CasaFamilia, FichaPerrito, Huella, Logo, Perrito } from "./marca/Marca";
import CitySelector from "@/components/CitySelector";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const conRouter = (el: ReactElement) => html(<MemoryRouter>{el}</MemoryRouter>);
const nada = () => undefined;
/** Clases de rojo/rosa (paleta de Tailwind o tokens de semáforo/error). */
const ROJO = /\b(?:bg|text|ring|border|stroke|fill)-(?:red|rose|pink|semaforo-rojo|error)\b/;

const PUBLICOS: EnlaceNav[] = [
  { a: "/", etiqueta: "Inicio", icono: HouseLine, actual: true },
  { a: "/test", etiqueta: "Test", icono: ClipboardText },
  { a: "/catalogo", etiqueta: "Catálogo", icono: PawPrint, candado: true, ariaLabel: "Catálogo: se abre al terminar el test" },
];

describe("Icono", () => {
  it("regular: decorativo, sin capa de acento", () => {
    const h = html(<Icono nombre={HouseLine} />);
    expect(h).toContain('aria-hidden="true"');
    expect(h).toContain('focusable="false"');
    expect(h).toContain('data-peso="regular"');
    expect(h).not.toContain('data-capa="acento"');
  });
  it("duotone: la capa de acento usa var(--icono-acento, currentColor) con opacidad 1 (precisión l)", () => {
    const h = html(<Icono nombre={HouseLine} duo acento="durazno-100" />);
    expect(h).toContain('data-peso="duotone"');
    expect(h).toContain('fill="var(--icono-acento, currentColor)"');
    expect(h).toContain("--icono-acento:var(--color-durazno-100)");
    expect(h).not.toContain('opacity="0.2"');
  });
});

describe("Button", () => {
  it("es un <button type=button> con el texto", () => {
    const h = html(<Button>Hacer el test</Button>);
    expect(h).toMatch(/^<button type="button"/);
    expect(h).toContain("Hacer el test");
  });
  it("cargando: deshabilitado, aria-busy y texto de carga (sin rueda giratoria)", () => {
    const h = html(<Button cargando textoCargando="Enviando…">Enviar</Button>);
    expect(h).toContain("disabled");
    expect(h).toContain('aria-busy="true"');
    expect(h).toContain("Enviando…");
    expect(h).not.toContain("animate-spin");
  });
  it("deshabilitado conserva su texto informativo en texto-2", () => {
    const h = html(<Button disabled>Elige una opción</Button>);
    expect(h).toContain("Elige una opción");
    expect(h).toContain("disabled:text-texto-2");
  });
  it("BotonEnlace es un enlace con forma de botón", () => {
    const h = conRouter(<BotonEnlace to="/test">Hacer el test</BotonEnlace>);
    expect(h).toMatch(/^<a [^>]*href="\/test"/);
  });
});

describe("Field", () => {
  it("etiqueta asociada, obligatorio y ayuda en aria-describedby", () => {
    const h = html(<Field id="correo" etiqueta="Correo" obligatorio ayuda="Solo para tu proceso." />);
    expect(h).toContain('for="correo"');
    expect(h).toContain('id="correo"');
    expect(h).toContain("required");
    expect(h).toContain('aria-describedby="correo-ayuda"');
  });
  it("con error: aria-invalid y el mensaje enlazado", () => {
    const h = html(<Field id="nombre" etiqueta="Nombre" error="Escribe el nombre." />);
    expect(h).toContain('aria-invalid="true"');
    expect(h).toContain('aria-describedby="nombre-error"');
    expect(h).toContain("Escribe el nombre.");
  });
  it("opcional lo dice en texto", () => {
    expect(html(<Field etiqueta="Teléfono" opcional />)).toContain("(opcional)");
  });
});

describe("ChoiceList", () => {
  const opciones = [
    { valor: "a", etiqueta: "Uno" },
    { valor: "b", etiqueta: "Dos" },
  ];
  it("fieldset con legend y radios nativos; nada marcado por defecto", () => {
    const h = html(<ChoiceList legenda="Pregunta" opciones={opciones} valor={null} onCambiar={nada} />);
    expect(h).toContain("<fieldset");
    expect(h).toContain("<legend");
    expect(h.match(/type="radio"/g)).toHaveLength(2);
    expect(h).not.toContain("checked");
  });
  it("marca solo la opción elegida", () => {
    const h = html(<ChoiceList legenda="Pregunta" opciones={opciones} valor="b" onCambiar={nada} />);
    expect(h.match(/checked=""/g)).toHaveLength(1);
    expect(h).toContain('data-activa="si"');
  });
});

describe("Card y Chip", () => {
  it("Card usa la etiqueta pedida y el radio 28 por defecto", () => {
    const h = html(<Card como="article">Hola</Card>);
    expect(h).toMatch(/^<article/);
    expect(h).toContain("border-radius:28px");
  });
  it("ningún tono de Chip es rojo", () => {
    for (const tono of ["laguna", "salvia", "ambar", "violeta", "durazno", "neutro"] as const) {
      expect(html(<Chip tono={tono}>x</Chip>)).not.toMatch(ROJO);
    }
  });
  it("ChipFiltro expone aria-pressed", () => {
    expect(html(<ChipFiltro activo>Riohacha</ChipFiltro>)).toContain('aria-pressed="true"');
    expect(html(<ChipFiltro activo={false}>Armenia</ChipFiltro>)).toContain('aria-pressed="false"');
  });
  it("ChipSemaforo (solo equipo) lleva punto y texto", () => {
    const h = html(<ChipSemaforo estado="rojo">Atender hoy</ChipSemaforo>);
    expect(h).toContain("Atender hoy");
    expect(h).toContain("bg-semaforo-rojo");
  });
});

describe("Dialogo", () => {
  it("<dialog> modal con título enlazado y botón Cerrar", () => {
    const h = html(
      <Dialogo abierto={false} onCerrar={nada} titulo="Antes de seguir">
        <p>Texto</p>
      </Dialogo>,
    );
    expect(h).toMatch(/^<dialog/);
    expect(h).toContain('aria-modal="true"');
    const id = /aria-labelledby="([^"]+)"/.exec(h)?.[1];
    expect(id).toBeTruthy();
    expect(h).toContain(`<h2 id="${id}"`);
    expect(h).toContain('aria-label="Cerrar"');
  });
  it("variantes: hoja con asa; diálogo sin asa", () => {
    expect(html(<Dialogo abierto={false} onCerrar={nada} titulo="t" variante="hoja" />)).toContain("w-10 self-center");
    expect(html(<Dialogo abierto={false} onCerrar={nada} titulo="t" variante="dialogo" />)).not.toContain("w-10 self-center");
  });
});

describe("ListenButton, Skeleton, EstadoConexion, Interruptor", () => {
  it("sin voz en el navegador, ListenButton no se muestra", () => {
    expect(html(<ListenButton texto="Hola" />)).toBe("");
  });
  it("Skeleton anuncia la carga una vez y los bloques son decorativos", () => {
    const h = html(<Skeleton etiqueta="Cargando animales…" />);
    expect(h).toContain('role="status"');
    expect(h).toContain("Cargando animales…");
    expect(h).toContain('aria-hidden="true"');
  });
  it("EstadoConexion: role=status y texto según el estado", () => {
    expect(html(<EstadoConexion enLinea={false} />)).toContain("Sin conexión");
    const h = html(<EstadoConexion enLinea pendientes={2} />);
    expect(h).toContain('role="status"');
    expect(h).toContain("En línea · 2 por subir");
  });
  it("Interruptor: role=switch y aria-checked", () => {
    expect(html(<Interruptor activo onCambiar={nada}>Avisos</Interruptor>)).toContain('role="switch" aria-checked="true"');
    expect(html(<Interruptor activo={false} onCambiar={nada}>Avisos</Interruptor>)).toContain('aria-checked="false"');
  });
});

describe("AnilloAfinidad (precisión f)", () => {
  it("nombre accesible con el porcentaje", () => {
    expect(html(<AnilloAfinidad valor={87} />)).toContain('aria-label="87 % de afinidad"');
  });
  it("siempre laguna, nunca rojo ni rosa, sea cual sea el puntaje", () => {
    for (const v of [0, 5, 20, 49, 50, 99, 100]) {
      const h = html(<AnilloAfinidad valor={v} />);
      expect(h).toContain('stroke="var(--color-laguna-700)"');
      expect(h).toContain('stroke="var(--color-laguna-100)"');
      expect(h).not.toMatch(/red|rose|pink|rojo|error/i);
    }
  });
});

describe("ProgresoTest", () => {
  it("progressbar con 'Situación N de 7' y el perrito curioso antes de elegir", () => {
    const h = html(<ProgresoTest situacion={3} />);
    expect(h).toContain('role="progressbar"');
    expect(h).toContain('aria-valuetext="Situación 3 de 7"');
    expect(h).toContain('aria-valuenow="2"');
    expect(h).toContain('data-estado="curioso"');
  });
  it("feliz al elegir y trotando al cambiar de situación", () => {
    expect(html(<ProgresoTest situacion={3} eligio />)).toContain('data-estado="feliz"');
    expect(html(<ProgresoTest situacion={4} moviendo />)).toContain('data-estado="movimiento"');
  });
});

describe("CaminoACasa", () => {
  it("en páginas cortas no se muestra (se decide al medir en el navegador)", () => {
    expect(html(<CaminoACasa secciones={[{ id: "a", etiqueta: "A" }]} />)).toBe("");
  });
  it("visible: riel y franja con progressbar accesible y botones de sección", () => {
    const h = html(<CaminoACasa secciones={[{ id: "a", etiqueta: "Cómo funciona" }]} minutos={3} siempreVisible />);
    expect(h.match(/role="progressbar"/g)?.length).toBe(2);
    expect(h).toContain('aria-label="Avance de lectura"');
    expect(h).toContain('aria-valuetext="0 %, faltan 3 min"');
    expect(h).toContain('aria-label="Ir a: Cómo funciona"');
  });
});

describe("HistoriasDeHogar (precisiones b y n)", () => {
  it("con una lista de historias vacía no se muestra y nada dice 'Historia real'", () => {
    const h = html(<HistoriasDeHogar historias={[]} />);
    expect(h).toBe("");
  });
  it("con src/data/historias.ts (D-063): 4 historias, la primera inmediata y las demás perezosas, con srcset y sizes", () => {
    const h = html(<HistoriasDeHogar />);
    expect(h).toContain("Historia real");
    expect(h).toContain('aria-label="Historia 1 de 4"');
    expect(h).toContain('aria-label="Historia 4 de 4"');
    expect((h.match(/<img /g) ?? []).length).toBe(4);
    expect((h.match(/loading="eager"/g) ?? []).length).toBe(1);
    expect((h.match(/loading="lazy"/g) ?? []).length).toBe(3);
    expect(h).toContain("srcSet=");
    expect(h).toContain("sizes=");
  });
  it("modo ejemplo (galería): etiqueta 'Ejemplo', nunca 'Historia real' ni 'compartida por su familia'", () => {
    const h = html(
      <HistoriasDeHogar ejemplos={[{ ilustracion: <Perrito tamano={100} />, alt: "Ilustración", titulo: "Así se verá", subtitulo: "Ejemplo" }]} />,
    );
    expect(h).toContain('aria-roledescription="carrusel"');
    expect(h).toContain("Ejemplo");
    expect(h).not.toContain("Historia real");
    expect(h).not.toContain("compartida por su familia");
    expect(h).not.toContain("<img");
  });
  it("con una historia autorizada: carrusel, segmentos, pausa y zonas de toque", () => {
    const h = html(
      <HistoriasDeHogar
        historias={[
          { foto: "/historias/a.webp", alt: "Un perro", encuadre: "50% 20%", titulo: "A encontró su hogar", subtitulo: "Adoptado", autorizada: true, autorizadaEl: "2026-12-01" },
          { foto: "/historias/b.webp", alt: "Una perra", encuadre: "50% 50%", titulo: "B encontró su hogar", subtitulo: "Adoptada", autorizada: true, autorizadaEl: "2026-12-02" },
        ]}
      />,
    );
    expect(h).toContain("Historia real");
    expect(h).toContain('aria-label="Historia 1 de 2"');
    expect(h).toContain('aria-label="Pausar historias"');
    expect(h).toContain('aria-label="Historia anterior"');
    expect(h).toContain('aria-label="Historia siguiente"');
    expect(h).toContain('alt="Un perro"');
  });
  it("una historia sin autorización escrita no se muestra", () => {
    const h = html(<HistoriasDeHogar historias={[{ foto: "/x.webp", alt: "x", encuadre: "50% 50%", titulo: "x", subtitulo: "x", autorizada: true, autorizadaEl: "" }]} />);
    expect(h).toBe("");
  });
});

describe("Navegación y shells", () => {
  it("BottomNav: nav con nombre, página actual y candado explicado", () => {
    const h = conRouter(<BottomNav enlaces={PUBLICOS} />);
    expect(h).toContain('<nav aria-label="Principal"');
    expect(h).toContain('aria-current="page"');
    expect(h).toContain('aria-label="Catálogo: se abre al terminar el test"');
  });
  it("BottomNav del equipo: botón destacado y contador", () => {
    const h = conRouter(<BottomNav variante="equipo" enlaces={[{ a: "/publicar", etiqueta: "Publicar", icono: Plus, destacado: true }, { a: "/panel", etiqueta: "Solicitudes", icono: ClipboardText, contador: 3 }]} />);
    expect(h).toContain('data-variante="equipo"');
    expect(h).toContain("bg-durazno-500");
    expect(h).toContain(">3<");
  });
  it("TopBar: enlace al inicio y navegación principal", () => {
    const h = conRouter(<TopBar enlaces={PUBLICOS} />);
    expect(h).toContain('href="/"');
    expect(h).toContain("Principal");
  });
  it("PublicShell: tema día, salto al contenido y <main id=contenido>", () => {
    const h = conRouter(<PublicShell enlaces={PUBLICOS}>Hola</PublicShell>);
    expect(h).toContain('data-tema="dia"');
    expect(h).toContain('href="#contenido"');
    expect(h).toContain('<main id="contenido"');
  });
  it("TeamShell: tema noche, organización y estado de conexión", () => {
    const h = conRouter(
      <TeamShell organizacion={{ nombre: "Fundación de ejemplo", verificada: false }} usuario={{ correo: "equipo@ejemplo.org", rol: "Fundación" }} enlaces={PUBLICOS} onSalir={nada} enLinea>
        Hola
      </TeamShell>,
    );
    expect(h).toContain('data-tema="noche"');
    expect(h).toContain("Fundación de ejemplo");
    expect(h).toContain("Verificación pendiente");
    expect(h).toContain('role="status"');
    expect(h).toContain('<main id="contenido"');
  });
});

describe("Marca", () => {
  it("logo, casa y perrito son decorativos o tienen nombre", () => {
    for (const el of [<Logo key="l" />, <CasaFamilia key="c" />, <Perrito key="p" />, <FichaPerrito key="f" />]) {
      const h = html(el);
      expect(h.includes('aria-hidden="true"') || h.includes('role="img"')).toBe(true);
    }
  });
  it("la ficha del perrito expone su estado", () => {
    expect(html(<FichaPerrito estado="feliz" />)).toContain('data-estado="feliz"');
  });
  it("el ícono de cierre existe en el set generado", () => {
    expect(X.r?.length).toBeGreaterThan(0);
  });
});

describe("S5 · D2 · cambios de componentes para la zona pública", () => {
  it("Button y BotonEnlace exponen su variante (data-variante) para comprobar el botón principal único", () => {
    expect(html(<Button>Hacer el test</Button>)).toContain('data-variante="principal"');
    expect(conRouter(<BotonEnlace to="/test" variante="durazno">Abrir mi catálogo</BotonEnlace>)).toContain('data-variante="durazno"');
  });
  it("Huella en tono durazno (chip del hero de InicioV4) usa el token durazno-600", () => {
    expect(html(<Huella tono="durazno" />)).toContain("var(--color-durazno-600)");
    expect(html(<Huella />)).toContain("var(--color-laguna-700)");
  });
  it("PublicShell pinta las franjas de la V1 (avisos) antes de la franja antiestafa", () => {
    const h = conRouter(
      <PublicShell enlaces={PUBLICOS} avisos={<p>Sin señal</p>} aviso={<p>Aleya nunca te pedirá dinero</p>}>
        Hola
      </PublicShell>,
    );
    expect(h.indexOf("Sin señal")).toBeGreaterThan(-1);
    expect(h.indexOf("Sin señal")).toBeLessThan(h.indexOf("Aleya nunca te pedirá dinero"));
  });
  it("PublicShell · cromado (S6 · D3): completo, sin menú inferior (Ficha en celular) y enfocado (test, postulación)", () => {
    const pinta = (cromado?: "completo" | "sin-menu-inferior" | "enfocado") =>
      conRouter(
        <PublicShell enlaces={PUBLICOS} avisos={<p>Sin señal</p>} aviso={<p>Franja antiestafa</p>} bajoEncabezado={<p>Camino</p>} pie={<footer>Pie</footer>} cromado={cromado}>
          Contenido
        </PublicShell>,
      );
    const completo = pinta();
    expect(completo).toContain("<header");
    expect(completo).toContain("Franja antiestafa");
    expect(completo).toContain("Pie");
    expect(completo).toContain('data-variante="publico"');
    expect(pinta("completo")).toBe(completo);

    const sinMenu = pinta("sin-menu-inferior");
    expect(sinMenu).toContain("Franja antiestafa");
    expect(sinMenu).toContain("Pie");
    expect(sinMenu).not.toContain('data-variante="publico"');

    const enfocado = pinta("enfocado");
    for (const quitado of ["<header", "Franja antiestafa", "Camino", "Pie", 'data-variante="publico"']) expect(enfocado, quitado).not.toContain(quitado);
    // Siempre quedan los avisos de estado, el salto al contenido y el <main>.
    expect(enfocado).toContain("Sin señal");
    expect(enfocado).toContain("Saltar al contenido");
    expect(enfocado).toContain('<main id="contenido"');
    expect(enfocado).toContain("Contenido");
  });
  it("CitySelector con clases V2: solo Riohacha y Armenia, radios con aria-checked y sin clases de la V1", () => {
    const v2 = { leyenda: "ley", grupo: "gru", opcion: "op", activa: "act", inactiva: "ina", nombre: "nom", detalle: "det" };
    const h = html(<CitySelector value="Armenia" onChange={nada} label="Tu ciudad" v2={v2} />);
    expect((h.match(/role="radio"/g) ?? []).length).toBe(2);
    expect(h).toContain("Riohacha");
    expect(h).toContain('aria-checked="true" class="op act"');
    expect(h).not.toContain("marca-");
    expect(h).not.toContain("slate-");
  });
});

describe("S7 · D4 · cambios de componentes para la zona del equipo", () => {
  const equipo = (extra: Partial<Parameters<typeof TeamShell>[0]> = {}) =>
    conRouter(
      <TeamShell organizacion={{ nombre: "Fundación de ejemplo", verificada: true }} usuario={{ correo: "equipo@ejemplo.org", rol: "Fundación" }} enlaces={PUBLICOS} onSalir={nada} enLinea {...extra}>
        Hola
      </TeamShell>,
    );
  it("TeamShell: 'Salir' en el menú de escritorio y en el encabezado del celular, ambos de 44 px", () => {
    const h = equipo();
    expect((h.match(/data-accion="salir"/g) ?? []).length).toBe(2);
    expect(h).toContain(">Salir<");
    expect(h).not.toMatch(/data-accion="salir"[^>]*class="[^"]*\bsize-10\b/);
  });
  it("TeamShell: sin 'Salir' cuando no hay cómo salir (onSalir ausente)", () => {
    const h = equipo({ onSalir: undefined });
    expect(h).not.toContain('data-accion="salir"');
  });
  it("TeamShell: las franjas de aviso (cola, PWA, conexión) van arriba de todo, también en celular", () => {
    const h = equipo({ avisos: <p data-aviso="x">Sin señal</p> });
    expect(h.indexOf('data-aviso="x"')).toBeGreaterThan(-1);
    expect(h.indexOf('data-aviso="x"')).toBeLessThan(h.indexOf('<main id="contenido"'));
  });
});

/**
 * GALERÍA /__v2 (D1 · solo `npm run dev`; nunca en el build de producción: App.tsx
 * la importa detrás de import.meta.env.DEV y `npm run verificar:v2` lo comprueba).
 *
 * Muestra cada componente de src/ui/v2 en sus estados, en tema día y tema noche,
 * para compararlo con las maquetas (docs/diseno/aleya-2.0/maquetas/).
 * TODO DATO DE AQUÍ ES DE EJEMPLO y lo dice: no hay fotos reales ni historias
 * inventadas (precisiones b y n). Vistas: ?vista=componentes | publica | equipo.
 */
import { useState, type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import "./galeria.css";
import Icono from "@/ui/v2/Icono";
import * as ICONOS from "@/ui/v2/iconos/phosphor";
import type { IconoSvg } from "@/ui/v2/iconos/tipos";
import Button, { BotonEnlace } from "@/ui/v2/Button";
import Field from "@/ui/v2/Field";
import ChoiceList from "@/ui/v2/ChoiceList";
import Card from "@/ui/v2/Card";
import Chip, { ChipFiltro, ChipSemaforo } from "@/ui/v2/Chip";
import Dialogo from "@/ui/v2/Dialogo";
import ListenButton from "@/ui/v2/ListenButton";
import Skeleton from "@/ui/v2/Skeleton";
import AnilloAfinidad from "@/ui/v2/AnilloAfinidad";
import EstadoConexion from "@/ui/v2/EstadoConexion";
import Interruptor from "@/ui/v2/Interruptor";
import ProgresoTest from "@/ui/v2/ProgresoTest";
import CaminoACasa from "@/ui/v2/CaminoACasa";
import HistoriasDeHogar from "@/ui/v2/HistoriasDeHogar";
import { BottomNav, TopBar, type EnlaceNav } from "@/ui/v2/navegacion";
import { PublicShell, TeamShell } from "@/ui/v2/shells";
import { CasaFamilia, FichaPerrito, Huella, Logo, Perrito, type EstadoPerrito } from "@/ui/v2/marca/Marca";
import { HISTORIAS } from "@/data/historias";

type Tema = "dia" | "noche";

const ENLACES_PUBLICOS: EnlaceNav[] = [
  { a: "/", etiqueta: "Inicio", icono: ICONOS.HouseLine, actual: true },
  { a: "/test", etiqueta: "Test", icono: ICONOS.ClipboardText },
  { a: "/catalogo", etiqueta: "Catálogo", icono: ICONOS.PawPrint, candado: true, ariaLabel: "Catálogo: se abre al terminar el test" },
  { a: "/seguimiento", etiqueta: "3-3-3", icono: ICONOS.CalendarHeart },
];

const ENLACES_EQUIPO: EnlaceNav[] = [
  { a: "/panel", etiqueta: "Panel", icono: ICONOS.HouseLine, actual: true },
  { a: "/panel#solicitudes", etiqueta: "Solicitudes", icono: ICONOS.ClipboardText, contador: 3 },
  { a: "/publicar", etiqueta: "Publicar", icono: ICONOS.Plus, destacado: true },
  { a: "/seguimiento", etiqueta: "3-3-3", icono: ICONOS.CalendarHeart },
  { a: "/escudo", etiqueta: "Escudo", icono: ICONOS.ShieldCheck },
];

const SECCIONES = [
  { id: "g-marca", etiqueta: "Marca" },
  { id: "g-iconos", etiqueta: "Íconos" },
  { id: "g-botones", etiqueta: "Botones" },
  { id: "g-formularios", etiqueta: "Formularios" },
  { id: "g-tarjetas", etiqueta: "Tarjetas y chips" },
  { id: "g-adoptante", etiqueta: "Piezas del adoptante" },
  { id: "g-navegacion", etiqueta: "Navegación" },
] as const;

const ESTADOS_PERRITO: EstadoPerrito[] = ["quieto", "movimiento", "curioso", "feliz", "animo", "salto"];

function Etiqueta({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-durazno-100 px-2 py-0.5 text-xs font-semibold text-durazno-100-texto">{children}</span>;
}

function Seccion({ id, titulo, children }: { id?: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-t` : undefined} className="scroll-mt-24 border-t border-linea py-8 noche:border-noche-linea">
      <h2 id={id ? `${id}-t` : undefined} className="mb-5 text-2xl font-bold tracking-tight">
        {titulo}
      </h2>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}

function Muestra({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 text-base font-semibold text-texto-2 noche:text-noche-texto-2">{titulo}</h3>
      <div className="flex flex-wrap items-start gap-4">{children}</div>
    </div>
  );
}

function iconosDisponibles(): Array<[string, IconoSvg]> {
  return Object.entries(ICONOS as Record<string, IconoSvg>).sort(([a], [b]) => a.localeCompare(b));
}

function Muestrario({ tema }: { tema: Tema }) {
  const sufijo = tema === "dia" ? "" : "-noche";
  const id = (base: string) => (tema === "dia" ? base : undefined);
  const [eleccion, setEleccion] = useState<string | null>("b");
  const [punto, setPunto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState(true);
  const [interruptor, setInterruptor] = useState(true);
  const [dialogo, setDialogo] = useState<null | "auto" | "hoja" | "dialogo" | "calida">(null);
  const [situacion, setSituacion] = useState(3);
  const [eligio, setEligio] = useState(false);

  return (
    <div data-tema={tema} className="px-5 py-6 md:px-10">
      <p className="mb-2 text-sm font-semibold tracking-[0.4px] text-texto-2 uppercase noche:text-noche-texto-2">{tema === "dia" ? "Tema día · zona pública" : "Tema noche · zona del equipo"}</p>

      <Seccion id={id("g-marca")} titulo={`Marca y mascota${tema === "noche" ? " (noche)" : ""}`}>
        <Muestra titulo="Logo y huella">
          <Logo tamano={48} />
          <Logo tamano={32} palabra />
          <Huella tamano={20} />
          <CasaFamilia tamano={56} />
          <CasaFamilia tamano={56} brilla />
        </Muestra>
        <Muestra titulo="Ficha del perrito: estados">
          {ESTADOS_PERRITO.map((e) => (
            <figure key={e} className="flex flex-col items-center gap-1">
              <FichaPerrito tamano={56} estado={e} />
              <figcaption className="font-codigo text-xs text-texto-2 noche:text-noche-texto-2">{e}</figcaption>
            </figure>
          ))}
          <figure className="flex flex-col items-center gap-1">
            <FichaPerrito tamano={56} estado="movimiento" trota />
            <figcaption className="font-codigo text-xs text-texto-2 noche:text-noche-texto-2">trota</figcaption>
          </figure>
        </Muestra>
        {tema === "dia" && (
          <Muestra titulo="Perrito grande (ilustración propia)">
            <Perrito tamano={200} />
          </Muestra>
        )}
      </Seccion>

      <Seccion id={id("g-iconos")} titulo="Íconos Phosphor (locales, alternativa a)">
        <Muestra titulo="Regular (controles) y duotone (conceptos) · 24 px">
          <ul className="grid w-full grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2" aria-label={`Íconos${sufijo}`}>
            {iconosDisponibles().map(([nombre, svg]) => (
              <li key={nombre} className="flex flex-col items-center gap-1 rounded-2xl bg-blanco p-2 text-center shadow-[inset_0_0_0_1px_var(--color-linea)] noche:bg-noche-1 noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
                <span className="flex gap-2">
                  {svg.r && <Icono nombre={svg} tamano={24} />}
                  {svg.d && <Icono nombre={svg} duo tamano={24} />}
                </span>
                <span className="font-codigo text-[11px] break-all text-texto-2 noche:text-noche-texto-2">{nombre}</span>
              </li>
            ))}
          </ul>
        </Muestra>
        <Muestra titulo="Acentos de la capa duotone">
          {(["laguna-100", "durazno-100", "salvia-100", "ambar-capa", "violeta-50"] as const).map((a) => (
            <span key={a} className="flex items-center gap-2 text-sm">
              <Icono nombre={ICONOS.HandHeart} duo acento={a} tamano={28} />
              {a}
            </span>
          ))}
        </Muestra>
      </Seccion>

      <Seccion id={id("g-botones")} titulo="Botones">
        <Muestra titulo="Variantes">
          <Button variante="principal" tamano="grande" iconoFinal={<Icono nombre={ICONOS.ArrowRight} />}>
            Hacer el test
          </Button>
          <Button variante="secundario">Ver cómo funciona</Button>
          <Button variante="durazno" icono={<Icono nombre={ICONOS.Heart} duo acento="blanco" />}>
            Apadrinar
          </Button>
          <Button variante="fantasma">Ahora no</Button>
        </Muestra>
        <Muestra titulo="Tamaños">
          <Button tamano="grande">Grande · 58 px</Button>
          <Button tamano="normal">Normal · 48 px</Button>
          <Button tamano="compacto">Compacto · 44 px</Button>
        </Muestra>
        <Muestra titulo="Estados">
          <Button disabled>Elige una opción</Button>
          <Button cargando textoCargando="Enviando…">
            Enviar solicitud
          </Button>
          <MemoryRouter>
            <BotonEnlace to="/test" variante="secundario">
              Enlace con forma de botón
            </BotonEnlace>
          </MemoryRouter>
        </Muestra>
      </Seccion>

      <Seccion id={id("g-formularios")} titulo="Formularios">
        <div className="grid w-full max-w-[920px] gap-5 md:grid-cols-2">
          <Field etiqueta="Correo" type="email" obligatorio placeholder="nombre@ejemplo.org" ayuda="Te escribimos solo por tu proceso." />
          <Field etiqueta="Teléfono" type="tel" opcional placeholder="300 000 0000" />
          <Field etiqueta="Nombre del animal" obligatorio defaultValue="" error="Escribe el nombre para seguir." />
          <Field etiqueta="Campo deshabilitado" disabled defaultValue="No editable" />
        </div>
        <div className="grid w-full max-w-[920px] gap-6 md:grid-cols-2">
          <ChoiceList
            legenda="Situación de ejemplo: un fin de semana libre…"
            opciones={[
              { valor: "a", etiqueta: "Salgo a caminar sin prisa" },
              { valor: "b", etiqueta: "Me quedo en casa con calma", detalle: "Opción con detalle" },
              { valor: "c", etiqueta: "Depende del día" },
            ]}
            valor={eleccion}
            onCambiar={setEleccion}
          />
          <ChoiceList
            legenda="Marcador de punto"
            marcador="punto"
            opciones={[
              { valor: "si", etiqueta: "Sí" },
              { valor: "no", etiqueta: "No" },
            ]}
            valor={punto}
            onCambiar={setPunto}
          />
        </div>
        <Muestra titulo="Interruptor">
          <Interruptor activo={interruptor} onCambiar={setInterruptor}>
            Avisarme por correo
          </Interruptor>
          <Interruptor activo={false} onCambiar={() => undefined} deshabilitado>
            Deshabilitado
          </Interruptor>
        </Muestra>
      </Seccion>

      <Seccion id={id("g-tarjetas")} titulo="Tarjetas, chips y estados">
        <Muestra titulo="Tarjetas">
          <Card className="w-64 p-5">
            <b className="font-display text-lg">Tarjeta</b>
            <p className="mt-1 text-sm text-texto-2 noche:text-noche-texto-2">Radio 28 px, borde de 1 px.</p>
          </Card>
          <Card interactiva className="w-64 p-5" tabIndex={0}>
            <b className="font-display text-lg">Interactiva</b>
            <p className="mt-1 text-sm text-texto-2 noche:text-noche-texto-2">Sube 4 px al pasar el mouse.</p>
          </Card>
          <Card destacada className="w-64 p-5">
            <b className="font-display text-lg">Destacada</b>
            <p className="mt-1 text-sm text-texto-2 noche:text-noche-texto-2">Radio 36 px.</p>
          </Card>
        </Muestra>
        <Muestra titulo="Chips de estado (sin rojo)">
          <Chip tono="laguna">Disponible</Chip>
          <Chip tono="salvia" icono={<Icono nombre={ICONOS.SealCheck} tamano={14} />}>
            Verificada
          </Chip>
          <Chip tono="ambar">En revisión</Chip>
          <Chip tono="violeta">Hogar de paso</Chip>
          <Chip tono="durazno">Necesita padrino</Chip>
          <Chip tono="neutro">Borrador</Chip>
        </Muestra>
        {tema === "noche" && (
          <Muestra titulo="Semáforo (solo zona del equipo)">
            <ChipSemaforo estado="verde">Al día</ChipSemaforo>
            <ChipSemaforo estado="amarillo">Revisar pronto</ChipSemaforo>
            <ChipSemaforo estado="rojo">Atender hoy</ChipSemaforo>
          </Muestra>
        )}
        <Muestra titulo="Filtros">
          <ChipFiltro activo={filtro} onClick={() => setFiltro((f) => !f)}>
            Riohacha
          </ChipFiltro>
          <ChipFiltro activo={!filtro} onClick={() => setFiltro((f) => !f)}>
            Armenia
          </ChipFiltro>
          <ChipFiltro activo={false} icono={<Icono nombre={ICONOS.SortDescending} tamano={16} />}>
            Ordenar
          </ChipFiltro>
        </Muestra>
        <Muestra titulo="Conexión">
          <EstadoConexion enLinea />
          <EstadoConexion enLinea pendientes={2} />
          <EstadoConexion enLinea={false} />
        </Muestra>
        <Muestra titulo="Esqueletos de carga">
          <Skeleton className="w-48" etiqueta={`Cargando tarjeta de ejemplo${sufijo}`} />
          <Skeleton variante="texto" className="w-64" etiqueta={`Cargando texto de ejemplo${sufijo}`} />
        </Muestra>
        <Muestra titulo="Hoja inferior y diálogo">
          <Button variante="secundario" onClick={() => setDialogo("auto")}>
            Abrir (automático)
          </Button>
          <Button variante="secundario" onClick={() => setDialogo("hoja")}>
            Abrir hoja inferior
          </Button>
          <Button variante="secundario" onClick={() => setDialogo("dialogo")}>
            Abrir diálogo
          </Button>
          {tema === "dia" && (
            <Button variante="secundario" onClick={() => setDialogo("calida")}>
              Abrir diálogo cálido
            </Button>
          )}
          <Dialogo
            abierto={dialogo !== null}
            onCerrar={() => setDialogo(null)}
            variante={dialogo === "hoja" || dialogo === "dialogo" ? dialogo : "auto"}
            calida={dialogo === "calida"}
            antetitulo="Ejemplo"
            titulo="Antes de seguir"
            icono={<Icono nombre={ICONOS.Info} duo tamano={28} />}
            pie={
              <Button anchoCompleto onClick={() => setDialogo(null)}>
                Entendido
              </Button>
            }
          >
            <p>Contenido de ejemplo del diálogo. Se cierra con Esc, con el botón Cerrar o tocando fuera.</p>
          </Dialogo>
        </Muestra>
      </Seccion>

      {tema === "dia" && (
        <Seccion id="g-adoptante" titulo="Piezas del adoptante">
          <Muestra titulo="Anillo de afinidad (siempre laguna, nunca rojo)">
            {[12, 48, 76, 97].map((v) => (
              <AnilloAfinidad key={v} valor={v} tamano={v > 90 ? 52 : 40} grosor={v > 90 ? 4.5 : 3.5} />
            ))}
          </Muestra>
          <Muestra titulo="Escuchar (solo si el navegador tiene voz)">
            <ListenButton texto="Texto de ejemplo para escuchar en voz alta." />
          </Muestra>
          <div className="w-full max-w-[760px]">
            <h3 className="mb-3 text-base font-semibold text-texto-2">Avance del test</h3>
            <div className="flex items-center gap-3 rounded-[22px] bg-blanco p-4 shadow-[inset_0_0_0_1px_var(--color-linea)]">
              <ProgresoTest situacion={situacion} eligio={eligio} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button tamano="compacto" variante="secundario" onClick={() => {
                  setSituacion((s) => Math.max(1, s - 1));
                  setEligio(false);
                }}>
                Anterior
              </Button>
              <Button tamano="compacto" variante="secundario" onClick={() => setEligio((e) => !e)}>
                {eligio ? "Quitar elección" : "Elegir opción"}
              </Button>
              <Button tamano="compacto" onClick={() => {
                  setSituacion((s) => Math.min(7, s + 1));
                  setEligio(false);
                }}>
                Siguiente
              </Button>
            </div>
          </div>
          <div className="w-full max-w-[760px]">
            <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-texto-2">
              Historias de hogar <Etiqueta>Ejemplo · ilustración propia</Etiqueta>
            </h3>
            <HistoriasDeHogar
              etiqueta="Historias de hogar (ejemplo)"
              ejemplos={[
                { ilustracion: <Perrito tamano={220} />, alt: "Ilustración del perrito de Aleya", titulo: "Así se verá una historia", subtitulo: "Ejemplo con ilustración · no es una familia real" },
                { ilustracion: <CasaFamilia tamano={180} brilla />, alt: "Ilustración de una casa con su familia", titulo: "Cada historia tendrá su foto", subtitulo: "Solo con autorización escrita de la familia" },
              ]}
            />
            <p className="mt-3 text-sm text-texto-2">
              Historias autorizadas en <code className="font-codigo">src/data/historias.ts</code>: {HISTORIAS.length}. Sin historias autorizadas, el componente real no se muestra.
            </p>
          </div>
        </Seccion>
      )}

      <Seccion id={id("g-navegacion")} titulo="Navegación">
        <MemoryRouter>
          {tema === "dia" && (
            <Muestra titulo="Barra superior (desde 1024 px reemplaza al menú inferior)">
              <div className="w-full overflow-hidden rounded-[22px] shadow-[inset_0_0_0_1px_var(--color-linea)]">
                <TopBar enlaces={ENLACES_PUBLICOS} acciones={<Button tamano="compacto">Hacer el test</Button>} />
              </div>
            </Muestra>
          )}
          <Muestra titulo={tema === "dia" ? "Menú inferior público (celular)" : "Menú inferior del equipo (celular)"}>
            <div className="w-[375px] max-w-full overflow-hidden rounded-[22px] shadow-[inset_0_0_0_1px_var(--color-linea)] noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]">
              <BottomNav enlaces={tema === "dia" ? ENLACES_PUBLICOS : ENLACES_EQUIPO} variante={tema === "dia" ? "publico" : "equipo"} etiqueta={`Menú inferior de ejemplo${sufijo}`} className="grid!" />
            </div>
          </Muestra>
        </MemoryRouter>
      </Seccion>
    </div>
  );
}

function VistaComponentes() {
  return (
    <div className="min-h-dvh">
      <header data-tema="dia" className="flex flex-wrap items-center gap-3 border-b border-linea px-5 py-4 md:px-10">
        <Logo tamano={36} palabra />
        <h1 className="text-[28px] font-bold tracking-tight">Galería V2</h1>
        <Etiqueta>Solo desarrollo · datos de ejemplo</Etiqueta>
        <nav aria-label="Vistas de la galería" className="ml-auto flex gap-2 text-sm font-semibold">
          <a className="rounded-xl px-3 py-2 underline" href="/__v2?vista=publica">
            Shell público
          </a>
          <a className="rounded-xl px-3 py-2 underline" href="/__v2?vista=equipo">
            Shell del equipo
          </a>
        </nav>
      </header>
      <div data-tema="dia">
        <CaminoACasa secciones={SECCIONES} minutos={4} siempreVisible />
      </div>
      <main>
        <Muestrario tema="dia" />
        <Muestrario tema="noche" />
      </main>
    </div>
  );
}

function VistaPublica() {
  return (
    <MemoryRouter>
      <PublicShell
        enlaces={ENLACES_PUBLICOS}
        aviso={<p className="mx-auto max-w-[1240px] px-5 py-2 text-center">Aleya nunca te pedirá dinero por adoptar.</p>}
        acciones={<Button tamano="compacto">Hacer el test</Button>}
        pie={<footer className="border-t border-linea px-5 py-6 text-sm text-texto-2">Pie de ejemplo · Riohacha y Armenia</footer>}
      >
        <div className="mx-auto max-w-[1240px] px-5 py-10 pb-28">
          <Etiqueta>Ejemplo</Etiqueta>
          <h1 className="mt-3 text-[40px] leading-tight font-bold tracking-tight">Shell público (tema día)</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-texto-2">Encabezado con logo y menú desde 1024 px; menú inferior en celular. <a href="/__v2" className="font-semibold text-laguna-700 underline">Volver a la galería</a></p>
        </div>
      </PublicShell>
    </MemoryRouter>
  );
}

function VistaEquipo() {
  return (
    <MemoryRouter>
      <TeamShell
        organizacion={{ nombre: "Fundación de ejemplo", verificada: true }}
        usuario={{ correo: "equipo@ejemplo.org", rol: "Fundación" }}
        enlaces={ENLACES_EQUIPO}
        onSalir={() => undefined}
        encabezado={<h1 className="text-2xl font-bold">Panel de ejemplo</h1>}
        accion={<Button variante="durazno" tamano="compacto" icono={<Icono nombre={ICONOS.Plus} />}>Publicar</Button>}
        pendientes={2}
      >
        <div className="px-5 py-8 pb-28 lg:px-10">
          <p className="max-w-[60ch] text-noche-texto-2">
            Shell del equipo (tema noche) con datos de ejemplo. <a href="/__v2" className="font-semibold text-laguna-clara underline">Volver a la galería</a>
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <ChipSemaforo estado="verde">Al día</ChipSemaforo>
            <ChipSemaforo estado="amarillo">Revisar pronto</ChipSemaforo>
            <ChipSemaforo estado="rojo">Atender hoy</ChipSemaforo>
          </div>
        </div>
      </TeamShell>
    </MemoryRouter>
  );
}

export default function Galeria() {
  const vista = new URLSearchParams(window.location.search).get("vista");
  if (vista === "publica") return <VistaPublica />;
  if (vista === "equipo") return <VistaEquipo />;
  return <VistaComponentes />;
}

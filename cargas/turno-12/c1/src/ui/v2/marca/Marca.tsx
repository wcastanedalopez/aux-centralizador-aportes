/**
 * MARCA Y MASCOTA de Aleya 2.0 (HANDOFF §6), a partir de docs/diseno/aleya-2.0/assets/.
 * Geometría copiada de los SVG del handoff, sin cambios. Los colores de la mascota
 * son fijos ("sus colores no cambian", HANDOFF §6): por eso este es el único archivo
 * de la V2 con colores fuera de los tokens (lo permite la prueba de tokens).
 * Las partes de color de marca usan los tokens (laguna-700, durazno-500, blanco).
 * Toda la mascota es decorativa: aria-hidden. Animaciones en mascota.css.
 */
import type { CSSProperties } from "react";

const LAGUNA = "var(--color-laguna-700)";
const DURAZNO = "var(--color-durazno-500)";
const DURAZNO_600 = "var(--color-durazno-600)";
const BLANCO = "var(--color-blanco)";
// Paleta propia del perrito criollo (HANDOFF §6).
const CARAMELO = "#D9925A";
const SOMBRA = "#C47A43";
const CLARO = "#F6E4CF";
const OREJAS = "#8E5631";
const OJOS = "#1B2A2E";
const MEJILLAS = "#F08A6C";
const LENGUA = "#FF8C78";
// Puerta de la casa (casa-familia.svg).
const PUERTA = "#FFD9C9";
const PUERTA_LUZ = "#FFE7DC";

interface TamanoProps {
  tamano?: number;
  className?: string;
  style?: CSSProperties;
}

/** Logo: cuadro laguna de radio 14/48, techo en trazo durazno y corazón blanco. Con `palabra`, "aleya" en Bricolage 700. */
export function Logo({ tamano = 32, palabra = false, className = "" }: TamanoProps & { palabra?: boolean }) {
  const svg = (
    <svg width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden="true" focusable="false" className="shrink-0">
      <rect width="48" height="48" rx="14" fill={LAGUNA} />
      <path d="M12.5 25.5L24 15l11.5 10.5" stroke={DURAZNO} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 37c-5.2-3.3-8.2-6.1-8.2-9.2a3.7 3.7 0 0 1 8.2-1.4 3.7 3.7 0 0 1 8.2 1.4c0 3.1-3 5.9-8.2 9.2z" fill={BLANCO} />
    </svg>
  );
  if (!palabra) return <span className={`inline-flex ${className}`}>{svg}</span>;
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      {svg}
      <b className="font-display font-bold" style={{ fontSize: Math.round(tamano * 0.69), letterSpacing: "-0.6px" }}>
        aleya
      </b>
    </span>
  );
}

/** Huella del camino: laguna, rotada 180° por defecto (HANDOFF §6). */
export function Huella({ tamano = 13, rotacion = 180, tono = "laguna", className = "", style }: TamanoProps & { rotacion?: number; tono?: "laguna" | "durazno" }) {
  return (
    <svg width={tamano} height={tamano} viewBox="-5 -5.5 10 11" aria-hidden="true" focusable="false" className={className} style={{ transform: `rotate(${rotacion}deg)`, ...style }}>
      <g fill={tono === "durazno" ? DURAZNO_600 : LAGUNA}>
        <ellipse cx="0" cy="2.2" rx="3.1" ry="2.6" />
        <ellipse cx="-3.4" cy="-1.6" rx="1.25" ry="1.5" />
        <ellipse cx="-1.2" cy="-3.3" rx="1.25" ry="1.55" />
        <ellipse cx="1.2" cy="-3.3" rx="1.25" ry="1.55" />
        <ellipse cx="3.4" cy="-1.6" rx="1.25" ry="1.5" />
      </g>
    </svg>
  );
}

/** Casa con la familia (destino). Con `brilla`, la puerta (.door) brilla: llegada del camino. */
export function CasaFamilia({ tamano = 42, brilla = false, className = "" }: TamanoProps & { brilla?: boolean }) {
  return (
    <span className={`inline-flex ${brilla ? "st-glow" : ""} ${className}`} data-brilla={brilla ? "si" : "no"}>
      <svg width={tamano} height={tamano} viewBox="2 4 44 42" aria-hidden="true" focusable="false">
        <path d="M6 21.5 L22 8.6 a3.2 3.2 0 0 1 4 0 L42 21.5 a2.5 2.5 0 0 1 .9 1.9 V40 a3 3 0 0 1 -3 3 H8.1 a3 3 0 0 1 -3 -3 V23.4 a2.5 2.5 0 0 1 .9 -1.9 Z" fill={LAGUNA} />
        <path className="door" d="M16.5 43 V29 a7.5 7.5 0 0 1 15 0 V43 Z" fill={PUERTA} />
        <path d="M18.5 43 V30 a5.5 5.5 0 0 1 11 0 V43 Z" fill={PUERTA_LUZ} />
        <circle cx="24" cy="31.2" r="1.9" fill={OJOS} />
        <path
          d="M18.8 33.4 c.2-.5.8-.6 1.2-.4 l2.6 1.3 c.4.2.9.3 1.4.3 s1-.1 1.4-.3 l2.6-1.3 c.4-.2 1-.1 1.2.4 .1.3 0 .6-.2.8 l-2.6 2.4 c-.3.3-.4.6-.4 1 V43 h-4 v-5.8 c0-.4-.1-.7-.4-1 l-2.6-2.4 c-.2-.2-.3-.5-.2-.8 Z"
          fill={OJOS}
        />
      </svg>
    </span>
  );
}

/** Cabeza del perrito (perrito-ficha.svg), con las partes animables .ear-l, .ear-r, .tongue, .eyesN y .eyesH. */
function CabezaPerrito() {
  return (
    <g transform="translate(0 8) rotate(-7 120 110)">
      <path d="M70 92 C 70 58, 92 46, 120 46 C 148 46, 170 58, 170 92 C 170 130, 148 148, 120 148 C 92 148, 70 130, 70 92 Z" fill={CARAMELO} />
      <path className="ear-l" d="M78 56 C 60 58, 50 82, 56 108 C 58 118, 70 118, 74 108 C 78 94, 84 72, 92 60 C 90 54, 84 54, 78 56 Z" fill={OREJAS} />
      <path className="ear-r" d="M150 52 C 166 40, 186 48, 184 70 C 183 78, 174 80, 170 74 C 166 66, 160 60, 150 58 Z" fill={OREJAS} />
      <path d="M94 118 C 94 104, 106 98, 120 98 C 134 98, 146 104, 146 118 C 146 134, 134 142, 120 142 C 106 142, 94 134, 94 118 Z" fill={CLARO} />
      <path d="M120 62 C 115 78, 114 94, 120 100 C 126 94, 125 78, 120 62 Z" fill={CLARO} />
      <g className="eyesN">
        <ellipse className="eye" cx="99" cy="94" rx="6.5" ry="7.5" fill={OJOS} />
        <ellipse className="eye" cx="141" cy="94" rx="6.5" ry="7.5" fill={OJOS} />
        <circle cx="101.5" cy="91" r="2.3" fill={BLANCO} />
        <circle cx="143.5" cy="91" r="2.3" fill={BLANCO} />
      </g>
      <g className="eyesH">
        <path d="M91 96 q8 -10 16 0 M133 96 q8 -10 16 0" fill="none" stroke={OJOS} strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="88" cy="110" rx="7" ry="4" fill={MEJILLAS} opacity="0.6" />
        <ellipse cx="152" cy="110" rx="7" ry="4" fill={MEJILLAS} opacity="0.6" />
      </g>
      <path d="M110 110 C 110 105, 130 105, 130 110 C 130 116, 124 120, 120 120 C 116 120, 110 116, 110 110 Z" fill={OJOS} />
      <path className="tongue" d="M114.5 128 c0 12 11 12 11 0 z" fill={LENGUA} />
      <path d="M120 120 v6 M120 126 c-3 5 -9 5 -11 1 M120 126 c3 5 9 5 11 1" fill="none" stroke={OJOS} strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/** Estados de la ficha del perrito (HANDOFF §6). */
export type EstadoPerrito = "quieto" | "movimiento" | "curioso" | "feliz" | "animo" | "salto";
const CLASE_ESTADO: Record<EstadoPerrito, string> = {
  quieto: "",
  movimiento: "moving",
  curioso: "curious",
  feliz: "happy",
  animo: "cheer happy",
  salto: "happy",
};

/**
 * Ficha del perrito: la cabeza dentro de un círculo blanco (riel, test, franja).
 * `tamano` = diámetro de la ficha; la cabeza ocupa ~85 %. `trota` = trote mientras hay movimiento.
 */
export function FichaPerrito({ tamano = 40, estado = "quieto", trota = false, conFicha = true, className = "" }: TamanoProps & { estado?: EstadoPerrito; trota?: boolean; conFicha?: boolean }) {
  const cabeza = Math.round(tamano * 0.85);
  const cara = (
    <span className={trota ? "st-trot" : ""} style={{ display: "flex" }}>
      <span className={`mood ${CLASE_ESTADO[estado]}`}>
        <svg width={cabeza} height={cabeza} viewBox="48 44 144 140" aria-hidden="true" focusable="false" style={{ overflow: "visible" }}>
          <CabezaPerrito />
        </svg>
      </span>
    </span>
  );
  return (
    <span aria-hidden="true" data-estado={estado} className={`inline-flex ${estado === "salto" ? "st-hop" : ""} ${className}`}>
      {conFicha ? (
        <span
          className="flex items-center justify-center rounded-full bg-blanco"
          style={{ width: tamano, height: tamano, boxShadow: "0 0 0 1px rgba(22,37,42,.08), 0 8px 18px -6px rgba(10,61,68,.5)" }}
        >
          {cara}
        </span>
      ) : (
        cara
      )}
    </span>
  );
}

/** Perrito criollo de cuerpo entero (perrito.svg, 240 × 260): cola que se mueve y ojos que parpadean. */
export function Perrito({ tamano = 240, salta = false, className = "" }: TamanoProps & { salta?: boolean }) {
  return (
    <span aria-hidden="true" className={`inline-flex ${salta ? "st-hop" : ""} ${className}`}>
      <svg width={tamano} height={Math.round((tamano * 260) / 240)} viewBox="0 0 240 260" aria-hidden="true" focusable="false">
        <ellipse cx="120" cy="247" rx="66" ry="7" fill={OJOS} opacity="0.07" />
        <path className="tail" d="M160 226 C 196 226, 214 200, 206 166 C 204 158, 196 158, 195 166 C 198 192, 184 208, 158 210 Z" fill={SOMBRA} />
        <path d="M74 244 C 66 196, 80 150, 120 146 C 160 150, 174 196, 166 244 Z" fill={CARAMELO} />
        <path d="M152 204 C 171 207, 173 232, 166 244 L 136 244 C 130 228, 135 206, 152 204 Z" fill={SOMBRA} />
        <path d="M104 162 C 110 156, 130 156, 136 162 C 140 182, 134 198, 120 204 C 106 198, 100 182, 104 162 Z" fill={CLARO} />
        <path d="M98 206 h20 v34 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill={CARAMELO} />
        <path d="M122 206 h20 v34 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill={CARAMELO} />
        <path d="M98 236 h20 v4 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill={CLARO} />
        <path d="M122 236 h20 v4 a6 6 0 0 1 -6 6 h-8 a6 6 0 0 1 -6 -6 z" fill={CLARO} />
        <path d="M84 146 C 102 152, 138 152, 156 146 L 154 160 C 136 168, 104 168, 86 160 Z" fill={LAGUNA} />
        <circle cx="120" cy="174" r="8.5" fill={DURAZNO} />
        <path d="M120 178.2 c-2.8-1.7-4.3-3.2-4.3-4.7a2 2 0 0 1 4.3-.8 2 2 0 0 1 4.3.8c0 1.5-1.5 3-4.3 4.7z" fill={BLANCO} />
        <g transform="translate(0 8) rotate(-7 120 110)">
          <path d="M70 92 C 70 58, 92 46, 120 46 C 148 46, 170 58, 170 92 C 170 130, 148 148, 120 148 C 92 148, 70 130, 70 92 Z" fill={CARAMELO} />
          <path d="M78 56 C 60 58, 50 82, 56 108 C 58 118, 70 118, 74 108 C 78 94, 84 72, 92 60 C 90 54, 84 54, 78 56 Z" fill={OREJAS} />
          <path d="M150 52 C 166 40, 186 48, 184 70 C 183 78, 174 80, 170 74 C 166 66, 160 60, 150 58 Z" fill={OREJAS} />
          <path d="M94 118 C 94 104, 106 98, 120 98 C 134 98, 146 104, 146 118 C 146 134, 134 142, 120 142 C 106 142, 94 134, 94 118 Z" fill={CLARO} />
          <path d="M120 62 C 115 78, 114 94, 120 100 C 126 94, 125 78, 120 62 Z" fill={CLARO} />
          <ellipse className="eye" cx="99" cy="94" rx="6.5" ry="7.5" fill={OJOS} />
          <ellipse className="eye" cx="141" cy="94" rx="6.5" ry="7.5" fill={OJOS} />
          <circle cx="101.5" cy="91" r="2.3" fill={BLANCO} />
          <circle cx="143.5" cy="91" r="2.3" fill={BLANCO} />
          <path d="M110 110 C 110 105, 130 105, 130 110 C 130 116, 124 120, 120 120 C 116 120, 110 116, 110 110 Z" fill={OJOS} />
          <path d="M115 108.5 q3 -1.5 6 0" stroke={BLANCO} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
          <path d="M120 120 v6 M120 126 c-3 5 -9 5 -11 1 M120 126 c3 5 9 5 11 1" fill="none" stroke={OJOS} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M115.5 130 c1 8 8 8 9 0 z" fill={LENGUA} />
        </g>
      </svg>
    </span>
  );
}

/** Corazón que aparece sobre el perrito al llegar a casa (CaminoACasa). */
export function CorazonLlegada({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden="true"
      className={`st-heart flex items-center justify-center rounded-full bg-blanco ${className}`}
      style={{ width: 22, height: 22, boxShadow: "0 6px 14px -4px rgba(21,62,68,0.45)", ...style }}
    >
      <svg width="13" height="13" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
        <path d="M240,102c0,70-103.79,126.66-108.21,129a8,8,0,0,1-7.58,0C119.79,228.66,16,172,16,102A62.07,62.07,0,0,1,78,40c20.65,0,38.73,8.88,50,23.89C139.27,48.88,157.35,40,178,40A62.07,62.07,0,0,1,240,102Z" fill={DURAZNO} />
      </svg>
    </span>
  );
}

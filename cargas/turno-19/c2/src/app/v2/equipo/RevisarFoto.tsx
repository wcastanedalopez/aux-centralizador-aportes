/**
 * PUNTO DE EXTENSIÓN "Revisar foto" (S7 · D4 · precisión n). Hoy no pinta nada.
 * La sesión AWS-IA lo llena: el botón junto a la foto de portada ("Revisar foto") que, con el consentimiento de la
 * organización, pedirá una revisión de calidad. Mientras tanto no hace llamadas externas (ni fetch, ni XHR), no toca la
 * CSP (amplify/customHttp.yml) y ninguna pantalla depende de él. La bandera interna sigue apagada.
 */
export const REVISAR_FOTO_ACTIVO = false;

export interface RevisarFotoProps {
  /** Foto de portada ya comprimida (solo nombre y peso), o null si todavía no hay. */
  foto: { nombre: string; kb: number } | null;
}

export default function RevisarFoto({ foto }: RevisarFotoProps) {
  void foto;
  if (!REVISAR_FOTO_ACTIVO) return null;
  return null;
}

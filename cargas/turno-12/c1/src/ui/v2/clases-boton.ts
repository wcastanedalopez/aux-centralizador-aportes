/** Clases de los botones de la V2 (HANDOFF §2 y §7). Separadas para reutilizarlas en enlaces. */
import { cn } from "./cn";

export type VarianteBoton = "principal" | "secundario" | "durazno" | "fantasma";
export type TamanoBoton = "grande" | "normal" | "compacto";

const BASE =
  "inline-flex select-none items-center justify-center gap-2.5 rounded-[18px] font-texto font-semibold no-underline transition-[background-color,transform,box-shadow] duration-180 ease-toque active:scale-[0.98] noche:rounded-[14px]";

const TAMANO: Record<TamanoBoton, string> = {
  grande: "min-h-[58px] px-7 text-[17px]",
  normal: "min-h-12 px-5 text-[15px]",
  compacto: "min-h-11 px-4 text-[15px]",
};

const VARIANTE: Record<VarianteBoton, string> = {
  principal:
    "bg-laguna-700 text-blanco hover:bg-laguna-hover noche:bg-durazno-500 noche:text-tinta noche:hover:bg-durazno-hover-noche",
  secundario:
    "bg-blanco text-tinta shadow-[inset_0_0_0_1px_var(--color-linea)] hover:bg-superficie noche:bg-noche-2 noche:text-noche-texto noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)] noche:hover:bg-noche-seleccion",
  durazno: "bg-durazno-500 text-tinta hover:bg-durazno-600",
  fantasma: "bg-transparent text-tinta hover:bg-superficie noche:text-noche-texto noche:hover:bg-noche-2",
};

/** Deshabilitado: el texto sigue informando ("Elige una opción", "Marca N casillas más"). */
const DESHABILITADO =
  "disabled:cursor-default disabled:bg-superficie disabled:text-texto-2 disabled:shadow-none disabled:active:scale-100 noche:disabled:bg-noche-2 noche:disabled:text-noche-texto-2";

export function clasesBoton(variante: VarianteBoton = "principal", tamano: TamanoBoton = "normal", anchoCompleto = false): string {
  return cn(BASE, TAMANO[tamano], VARIANTE[variante], DESHABILITADO, anchoCompleto && "w-full");
}

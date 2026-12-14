/**
 * AVISO ANTIESTAFA (S5 · D2; maquetas AvisoV4 y AvisoMovilV4). Contenido del Dialogo
 * (hoja inferior en celular, diálogo desde 768 px; foco atrapado y Esc con <dialog>).
 * Textos literales de la maqueta. Se omite "Cómo reconocer una estafa": esa página
 * no existe (PLAN §4.2, D-030). Textos PENDIENTE VALIDACIÓN LEGAL (informe D2 §6).
 */
import Button from "@/ui/v2/Button";
import Icono from "@/ui/v2/Icono";
import { Heart, SealCheck, WarningOctagon } from "@/ui/v2/iconos/phosphor";
import type { AcentoIcono } from "@/ui/v2/Icono";
import type { IconoSvg } from "@/ui/v2/iconos/tipos";
import type { ReactNode } from "react";

const PUNTOS: Array<{ n: string; icono: IconoSvg; acento: AcentoIcono; texto: ReactNode }> = [
  { n: "01", icono: Heart, acento: "durazno-100", texto: "Ninguna fundación cobra por entregar un animal." },
  {
    n: "02",
    icono: SealCheck,
    acento: "salvia-100",
    texto: (
      <>
        Si apadrinas, aporta solo a cuentas con el sello <b>Verificada</b> que ves dentro de la app.
      </>
    ),
  },
  { n: "03", icono: WarningOctagon, acento: "ambar-capa", texto: "¿Te pidieron dinero por redes a nombre de una fundación? Es estafa: repórtalo." },
];

export default function AvisoEstafas() {
  return (
    <ol className="m-0 list-none p-0 pt-1">
      {PUNTOS.map((p) => (
        <li key={p.n} className="flex items-start gap-4 border-b border-linea py-[18px]">
          <span className="flex size-11 flex-none items-center justify-center rounded-[14px] bg-blanco shadow-[inset_0_0_0_1px_var(--color-linea)]">
            <Icono nombre={p.icono} duo acento={p.acento} tamano={22} />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="font-display text-[13px] font-bold text-laguna-700">{p.n}</span>
            <span className="text-base leading-normal md:text-[17px]">{p.texto}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

AvisoEstafas.Pie = function PieAviso({ onEntendido }: { onEntendido: () => void }) {
  return (
    <Button tamano="grande" anchoCompleto onClick={onEntendido} data-autofoco>
      Entendido
    </Button>
  );
};

/** 404 V2 (S5 · D2): mismos textos que la V1, con la mascota (FichaPerrito "curioso"). */
import { BotonEnlace } from "@/ui/v2/Button";
import Icono from "@/ui/v2/Icono";
import { HouseLine } from "@/ui/v2/iconos/phosphor";
import { FichaPerrito } from "@/ui/v2/marca/Marca";
import { cn } from "@/ui/v2/cn";
import { CONTENEDOR, TITULO_PAGINA } from "./estilo";

export default function NoEncontradaV2() {
  return (
    <div className={cn(CONTENEDOR, "flex flex-col items-center gap-4 py-16 text-center lg:py-28")}>
      <FichaPerrito tamano={96} estado="curioso" />
      <h1 className={TITULO_PAGINA}>Esta página no existe</h1>
      <p className="m-0 text-[17px] text-texto-2 lg:text-xl">Puede que el enlace esté incompleto.</p>
      <BotonEnlace to="/" tamano="grande" className="mt-3" icono={<Icono nombre={HouseLine} tamano={20} />}>
        Volver al inicio
      </BotonEnlace>
    </div>
  );
}

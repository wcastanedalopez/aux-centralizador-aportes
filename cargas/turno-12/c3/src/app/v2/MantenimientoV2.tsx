/**
 * MANTENIMIENTO V2 (S5 · D2). Mismos textos y misma regla que la V1
 * (src/components/Mantenimiento.tsx, A3 · SEG-04): no pide datos ni ofrece herramientas.
 * Solo existe con VITE_UI_V2 encendida; apagada, vite.config.ts la cambia por un módulo vacío.
 */
import "@/ui/v2/estilos/v2.css";
import { BRAND } from "@/config/brand";
import { CasaFamilia, Logo } from "@/ui/v2/marca/Marca";

export default function MantenimientoV2() {
  return (
    <div data-tema="dia" className="flex min-h-dvh flex-col bg-papel font-texto text-tinta">
      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
        <Logo tamano={44} />
        <div className="flex w-full flex-col items-center gap-4 rounded-[32px] bg-blanco p-8 shadow-sombra-1">
          <CasaFamilia tamano={72} />
          <h1 className="m-0 text-[30px] leading-[1.05] font-bold tracking-[-1px]">{BRAND.name} está en mantenimiento</h1>
          <p className="m-0 text-[17px] leading-normal text-texto-2">
            Estamos ajustando el servicio para cuidar bien tus datos. Vuelve a intentarlo en unas horas: los animales siguen esperando una familia.
          </p>
          <p className="m-0 text-sm text-texto-3">Si eres de una fundación aliada, avísale al equipo técnico.</p>
        </div>
      </main>
    </div>
  );
}

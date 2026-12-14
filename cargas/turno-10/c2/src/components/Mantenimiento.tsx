/**
 * Pantalla que se muestra si un despliegue de producción quedó sin conexión a
 * la base de datos (A3 · SEG-04). No pide datos ni ofrece herramientas: así
 * nadie se postula "en el aire" ni ve funciones internas.
 */
import { House } from "lucide-react";
import { BRAND } from "@/config/brand";

export default function Mantenimiento() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center p-6 text-center">
      <div className="tarjeta w-full p-8">
        <House className="mx-auto h-10 w-10 text-slate-700" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-extrabold">{BRAND.name} está en mantenimiento</h1>
        <p className="mt-2 text-sm text-slate-700">
          Estamos ajustando el servicio para cuidar bien tus datos. Vuelve a intentarlo en unas horas: los animales siguen esperando una familia.
        </p>
        <p className="mt-4 text-xs text-slate-600">Si eres de una fundación aliada, avísale al equipo técnico.</p>
      </div>
    </main>
  );
}

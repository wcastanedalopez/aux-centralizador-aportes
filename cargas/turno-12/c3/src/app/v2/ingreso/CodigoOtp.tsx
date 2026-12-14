/**
 * CÓDIGO DE 6 DÍGITOS (S5 · D2; maquetas IngresoV4 e IngresoMovilV4).
 * - 6 casillas con aria-label "Dígito N" dentro de un grupo "Código de 6 dígitos".
 * - Pegar el código completo (o que el celular lo autocomplete: autocomplete="one-time-code")
 *   llena todas las casillas. Flechas y borrar mueven el foco.
 * - Error de campo: borde 2 px y mensaje con ícono unido por aria-describedby (como Field).
 *   Es el único rojo de esta pantalla y es de la zona del equipo (tema noche).
 */
import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import Icono from "@/ui/v2/Icono";
import { WarningCircle } from "@/ui/v2/iconos/phosphor";
import { cn } from "@/ui/v2/cn";
import { LARGO_CODIGO, pegarCodigo } from "./otp-logica";

export interface CodigoOtpProps {
  casillas: string[];
  onCambio: (casillas: string[]) => void;
  error?: string | null;
  deshabilitado?: boolean;
}

export default function CodigoOtp({ casillas, onCambio, error, deshabilitado = false }: CodigoOtpProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const errorId = "codigo-error";
  const enfocar = (i: number) => refs.current[Math.max(0, Math.min(LARGO_CODIGO - 1, i))]?.focus();

  const escribir = (i: number, valor: string) => {
    const r = pegarCodigo(casillas, i, valor);
    if (valor === "") {
      const nuevas = [...casillas];
      nuevas[i] = "";
      onCambio(nuevas);
      return;
    }
    onCambio(r.casillas);
    enfocar(valor.replace(/\D/g, "").length > 1 ? r.foco : i + 1);
  };

  const alPegar = (i: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const r = pegarCodigo(casillas, i, e.clipboardData.getData("text"));
    onCambio(r.casillas);
    enfocar(r.foco);
  };

  const alTeclear = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !casillas[i] && i > 0) {
      e.preventDefault();
      const nuevas = [...casillas];
      nuevas[i - 1] = "";
      onCambio(nuevas);
      enfocar(i - 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      enfocar(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      enfocar(i + 1);
    }
  };

  return (
    <div className="flex flex-col">
      <div role="group" aria-label="Código de 6 dígitos" aria-describedby={error ? errorId : undefined} className="grid grid-cols-6 gap-2.5">
        {casillas.map((c, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            aria-label={`Dígito ${i + 1}`}
            aria-invalid={error ? true : undefined}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            value={c}
            disabled={deshabilitado}
            onChange={(e) => escribir(i, e.target.value)}
            onPaste={alPegar(i)}
            onKeyDown={alTeclear(i)}
            onFocus={(e) => e.currentTarget.select()}
            className={cn(
              "h-[60px] w-full min-w-0 rounded-2xl border-0 text-center font-codigo text-2xl font-semibold outline-none lg:h-[68px] lg:rounded-[18px] lg:text-[28px]",
              "bg-blanco text-tinta noche:bg-noche-2 noche:text-noche-texto",
              error
                ? "shadow-[inset_0_0_0_2px_var(--color-error)] noche:shadow-[inset_0_0_0_2px_var(--color-semaforo-rojo)]"
                : "shadow-[inset_0_0_0_1.5px_var(--color-borde-input)] noche:shadow-[inset_0_0_0_1px_var(--color-noche-linea)]",
              "focus-visible:outline-2 focus-visible:outline-offset-3 disabled:opacity-60",
            )}
          />
        ))}
      </div>
      {error && (
        <span id={errorId} role="alert" className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-error noche:text-semaforo-rojo">
          <Icono nombre={WarningCircle} tamano={16} />
          {error}
        </span>
      )}
    </div>
  );
}

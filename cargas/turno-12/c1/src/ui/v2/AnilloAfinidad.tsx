/**
 * ANILLO DE AFINIDAD (HANDOFF §7; maquetas CatalogoV4 y CatalogoMovilV4).
 * Anillo SVG: trazo 3–5 px `laguna-700` sobre la pista `laguna-100`, con la cifra en
 * Bricolage y un "%" pequeño. aria-label "N % de afinidad".
 * SIEMPRE laguna, sea cual sea el puntaje: hacia el adoptante nunca hay rojo ni rosa
 * (precisión f, D-021). No recibe estado del semáforo a propósito.
 */
import { cn } from "./cn";
import { porcentajeSeguro } from "./logica";


export default function AnilloAfinidad({ valor, tamano = 34, grosor = 3.5, className }: { valor: number; tamano?: number; grosor?: 3 | 3.5 | 4 | 4.5 | 5; className?: string }) {
  const pct = porcentajeSeguro(valor);
  const c = tamano / 2;
  const r = c - grosor / 2 - 0.05;
  const largo = 2 * Math.PI * r;
  const cifra = Math.max(11, Math.round(tamano * 0.32));
  return (
    <span role="img" aria-label={`${pct} % de afinidad`} className={cn("relative inline-block flex-none", className)} style={{ width: tamano, height: tamano }}>
      <svg width={tamano} height={tamano} aria-hidden="true" focusable="false" style={{ transform: "rotate(-90deg)" }}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-laguna-100)" strokeWidth={grosor} />
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          stroke="var(--color-laguna-700)"
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={largo.toFixed(2)}
          strokeDashoffset={(largo * (1 - pct / 100)).toFixed(2)}
          data-anillo="valor"
        />
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display font-bold text-tinta" style={{ fontSize: cifra }}>
        {pct}
        <span style={{ fontSize: Math.round(cifra * 0.6) }}>%</span>
      </span>
    </span>
  );
}

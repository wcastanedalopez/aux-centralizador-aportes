/**
 * ACOMPAÑAMIENTO POST-ADOPCIÓN · REGLA 3-3-3 (público, sin cuenta).
 * El adoptante lee la cápsula del momento y reporta por WhatsApp (canal
 * natural en Riohacha y Armenia). La fundación marca el hito recibido en su
 * Semáforo. No se suben fotos de adoptantes al servidor: $0 y menos datos
 * personales almacenados.
 */
import { useState } from "react";
import { CircleCheck, HeartPulse, MessageCircle, TriangleAlert } from "lucide-react";
import { CITY_INFO } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import CitySelector from "@/components/CitySelector";
import { MILESTONES_333 } from "@/data/followup-333";
import type { FollowupMilestone } from "@/lib/types";
import { buildWhatsAppLink } from "@/lib/whatsapp";

const MOODS = [
  { id: "bien", label: "😊 Muy bien" },
  { id: "adaptando", label: "🙂 Adaptándonos" },
  { id: "ayuda", label: "🆘 Necesito orientación" },
];

export default function Seguimiento() {
  const { city, setCity } = useApp();
  const [active, setActive] = useState<FollowupMilestone>("DIA_3");
  const [mood, setMood] = useState("bien");
  const [note, setNote] = useState("");
  const m = MILESTONES_333.find((x) => x.id === active) ?? MILESTONES_333[0]!;

  const report = buildWhatsAppLink(null, [
    mood === "ayuda" ? `🆘 *Pido orientación · ${m.title}*` : `🐾 *Reporte de seguimiento · ${m.title}*`,
    `Ánimo de la familia: ${MOODS.find((x) => x.id === mood)?.label ?? mood}`,
    note ? `Notas: ${note.slice(0, 500)}` : "",
    `Adjunto: ${m.evidence}`,
  ].filter(Boolean));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold">
          <HeartPulse className="h-6 w-6 text-rose-500" /> Acompañamiento 3-3-3
        </h1>
        <p className="text-sm text-slate-600">3 días para descomprimir, 3 semanas para aprender la rutina, 3 meses para sentirse en casa.</p>
      </div>
      {!city && <CitySelector value={city} onChange={setCity} compact />}

      <div className="grid grid-cols-4 gap-2">
        {MILESTONES_333.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setActive(x.id)}
            className={`rounded-2xl border-2 p-3 text-center text-sm font-extrabold ${active === x.id ? "border-marca-600 bg-marca-50" : "border-slate-200 bg-white"}`}
          >
            Día {x.day}
          </button>
        ))}
      </div>

      <article className="tarjeta space-y-4 p-5 animar-entrada" key={m.id}>
        <div>
          <h2 className="text-xl font-extrabold">{m.title}</h2>
          <p className="text-sm text-slate-600">{m.phase}</p>
        </div>
        <div>
          <p className="etiqueta mb-1.5">Es normal que…</p>
          <ul className="space-y-1.5 text-sm">
            {m.normal.map((n) => (
              <li key={n} className="flex gap-2">
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-marca-600" /> {n}
              </li>
            ))}
          </ul>
        </div>
        <p className="rounded-2xl bg-marca-50 p-4 text-sm leading-relaxed text-marca-950">{m.advice}</p>
        {city && (
          <p className="rounded-2xl bg-arena-100 p-3 text-sm">
            <strong>{CITY_INFO[city].chip}:</strong> {m.cityTip[city]}
          </p>
        )}
        <div className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900">
          <p className="flex items-center gap-1.5 font-bold">
            <TriangleAlert className="h-4 w-4" /> Ve al veterinario si notas:
          </p>
          <p>{m.redFlags.join(" · ")}</p>
        </div>
      </article>

      <section className="tarjeta space-y-3 p-5">
        <h2 className="font-extrabold">Enviar mi reporte a la fundación</h2>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((x) => (
            <button key={x.id} type="button" onClick={() => setMood(x.id)} className={`pildora ${mood === x.id ? "border-marca-600 bg-marca-600 text-white" : "border-slate-300 bg-white"}`}>
              {x.label}
            </button>
          ))}
        </div>
        <textarea className="campo min-h-20" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="¿Cómo come, duerme y se comporta?" />
        <a href={report} target="_blank" rel="noopener noreferrer" className="boton-whatsapp w-full">
          <MessageCircle className="h-5 w-5" /> {mood === "ayuda" ? "Pedir orientación por WhatsApp" : "Enviar reporte por WhatsApp"}
        </a>
        <p className="text-xs text-slate-500">Elige el chat de tu fundación y adjunta la foto: {m.evidence.toLowerCase()}</p>
      </section>
    </div>
  );
}

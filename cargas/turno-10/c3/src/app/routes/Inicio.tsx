import { Link } from "react-router";
import { ArrowRight, Camera, ClipboardList, Compass, FileText, HandHeart, ShieldCheck, Sparkles } from "lucide-react";
import { BRAND, CITY_INFO, otherCity } from "@/config/brand";
import { useApp } from "@/app/AppContext";
import AvisoPerfilGuardado from "@/components/AvisoPerfilGuardado";
import CitySelector from "@/components/CitySelector";

export default function Inicio() {
  const { city, setCity, profile, demo } = useApp();

  return (
    <div className="space-y-8 animar-entrada">
      <section className="tarjeta overflow-hidden">
        <div className="bg-gradient-to-br from-marca-600 to-marca-900 px-5 py-8 text-white sm:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-marca-100">{BRAND.tagline}</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">
            No elijas por la foto. <br className="hidden sm:block" />
            Encuentra un compañero compatible con tu vida real.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-marca-50 sm:text-base">
            Un test de 7 situaciones cotidianas (2 minutos) cruza tu estilo de vida con la personalidad de cada animal rescatado. Sin
            contraseñas, sin formularios eternos, 100% gratis.
          </p>
        </div>
        <div className="space-y-5 p-5 sm:p-8">
          <CitySelector value={city} onChange={setCity} label="Elige tu ciudad (operamos solo en estas dos):" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Link to={profile ? "/catalogo" : "/test"} className="boton-primario min-h-14 text-base">
              <Sparkles className="h-5 w-5" />
              {profile ? "Ver animales compatibles conmigo" : "Quiero adoptar o apadrinar"}
              <ArrowRight className="h-5 w-5" />
            </Link>
            <Link to="/publicar" className="boton-secundario min-h-14 text-base">
              <Camera className="h-5 w-5 text-marca-600" /> Soy fundación: publicar en 45 s
            </Link>
          </div>
          <AvisoPerfilGuardado />
        </div>
      </section>

      {city && (
        <section className="tarjeta p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Puente {CITY_INFO.Riohacha.emoji} Riohacha ↔ {CITY_INFO.Armenia.emoji} Armenia</h2>
          <p className="mt-1 text-sm text-slate-600">
            ¿No puedes adoptar hoy? Desde {CITY_INFO[city].label} puedes apadrinar el tratamiento de un rescatado en{" "}
            {CITY_INFO[otherCity(city)].label}. El dinero va directo al canal verificado de la fundación o de su veterinaria aliada:{" "}
            {BRAND.name} nunca recibe ni intermedia pagos.
          </p>
          <Link to="/catalogo?modo=apadrinar" className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-marca-700">
            <HandHeart className="h-4 w-4" /> Ver casos que buscan padrino
          </Link>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-extrabold">Cómo funciona</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {[
            { n: 1, t: "Test de 2 minutos", d: "7 dilemas cotidianos sin respuestas “buenas” o “malas”. Mide energía, tiempo en casa, paciencia, holgura económica y tu hogar." },
            { n: 2, t: "Catálogo ordenado por compatibilidad", d: "Cada animal muestra tu % de match y por qué. Antes de postularte confirmas sus compromisos de salud." },
            { n: 3, t: "Acompañamiento 3-3-3", d: "La fundación te contacta por WhatsApp, firman el acta desde el celular y te acompañamos los días 3, 15, 30 y 90." },
          ].map((s) => (
            <li key={s.n} className="tarjeta p-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-marca-100 text-sm font-extrabold text-marca-700">{s.n}</span>
              <h3 className="mt-2 font-bold">{s.t}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="tarjeta p-5 sm:p-6">
        <h2 className="text-lg font-extrabold">{demo ? "Recorrido del Modo Demo Unificado" : "Accesos rápidos"}</h2>
        {demo && (
          <p className="mt-1 text-sm text-slate-600">
            Todo está conectado: haz el test, postúlate a un animal y verás tu solicitud aparecer en el Semáforo de la fundación; apruébala y
            pásala al Acta con firma táctil. Ideal para mostrar en una visita de campo, incluso sin señal.
          </p>
        )}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {[
            { to: "/test", icon: Sparkles, t: "1 · Test psicométrico", d: "Tu vector 5D en 2 minutos" },
            { to: "/catalogo", icon: Compass, t: "2 · Catálogo con % de match", d: "Desbloqueo ético antes de postular" },
            { to: "/panel", icon: ClipboardList, t: "3 · Semáforo de la fundación", d: "Verde, amarillo y rojo con explicación" },
            { to: "/contrato", icon: FileText, t: "4 · Acta con firma táctil", d: "Ley 1774 · Ley 1581 · Ley 527" },
            { to: "/publicar", icon: Camera, t: "Publicar rescatado (offline)", d: "Fotos comprimidas a < 38 KB" },
            { to: "/escudo", icon: ShieldCheck, t: "Escudo anti-maltrato", d: "Verificación HMAC sin listas públicas" },
          ].map(({ to, icon: Icon, t, d }) => (
            <Link key={to} to={to} className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3.5 hover:border-marca-500 hover:bg-marca-50">
              <Icon className="h-5 w-5 shrink-0 text-marca-600" />
              <span>
                <span className="block text-sm font-bold">{t}</span>
                <span className="block text-xs text-slate-500">{d}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

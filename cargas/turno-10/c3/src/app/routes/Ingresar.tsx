/**
 * INGRESO DE FUNDACIONES con CÓDIGO de 6 dígitos al correo (OTP).
 * Por qué código y no "enlace mágico": en una PWA instalada, el enlace del
 * correo se abre en el navegador y NO en la app, así que la sesión quedaba
 * en el lugar equivocado. El código se escribe dentro de la app.
 * Nadie puede auto-registrarse: la administración invita cada cuenta.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { KeyRound, Mail } from "lucide-react";
import { useApp } from "@/app/AppContext";
import { sendLoginCode, verifyLoginCode } from "@/lib/supabase-service";

export default function Ingresar() {
  const { demo, membership, refreshMembership } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (demo) {
    return (
      <div className="tarjeta mx-auto max-w-md space-y-3 p-6">
        <h1 className="text-xl font-extrabold">Modo demo</h1>
        <p className="text-sm text-slate-600">Sin base de datos conectada entras automáticamente como curaduría para probar todo el flujo.</p>
        <Link to="/panel" className="boton-primario w-full">
          Ir al Semáforo
        </Link>
      </div>
    );
  }

  if (membership) {
    return (
      <div className="tarjeta mx-auto max-w-md space-y-3 p-6">
        <h1 className="text-xl font-extrabold">Ya ingresaste</h1>
        <p className="text-sm text-slate-600">{membership.email}</p>
        <Link to="/panel" className="boton-primario w-full">
          Ir al Semáforo
        </Link>
      </div>
    );
  }

  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await sendLoginCode(email);
      setSent(true);
      setMsg("Te enviamos un código. Revisa también la carpeta de spam.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "No se pudo enviar el código.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await verifyLoginCode(email, code);
      await refreshMembership();
      navigate("/panel");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Código inválido.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tarjeta mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-xl font-extrabold">Acceso para fundaciones</h1>
      <label className="block">
        <span className="etiqueta">Correo invitado</span>
        <input className="campo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={sent} />
      </label>
      {!sent ? (
        <button type="button" disabled={busy || !/^\S+@\S+\.\S+$/.test(email)} onClick={() => void send()} className="boton-primario w-full">
          <Mail className="h-4 w-4" /> Enviarme el código
        </button>
      ) : (
        <>
          <label className="block">
            <span className="etiqueta">Código recibido</span>
            <input className="campo text-center font-mono text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </label>
          <button type="button" disabled={busy || code.length < 6} onClick={() => void verify()} className="boton-primario w-full">
            <KeyRound className="h-4 w-4" /> Entrar
          </button>
          <button type="button" onClick={() => setSent(false)} className="w-full text-xs font-semibold text-slate-500">
            Cambiar correo
          </button>
        </>
      )}
      {msg && <p className="text-sm text-slate-700">{msg}</p>}
    </div>
  );
}

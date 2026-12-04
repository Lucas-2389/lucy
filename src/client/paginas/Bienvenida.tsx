import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api, type Sesion } from "../api";
import { Boton, Chakana, Modal, MensajeError, avisar } from "../componentes";
import { inicioDeRol, useSesion } from "../sesion";

/** Paisaje andino con usnu (pirámide escalonada) y sol Inti */
function Paisaje() {
  return (
    <svg viewBox="0 0 390 160" className="w-full h-auto block" aria-hidden="true">
      <path d="M0 140 L70 70 L150 120 L230 60 L330 120 L390 90 L390 160 L0 160Z" fill="#E8A33D" opacity="0.25" />
      <path d="M0 150 L110 85 L200 140 L290 75 L390 140 L390 160 L0 160Z" fill="#C0522D" opacity="0.18" />
      <g transform="translate(195 62)">
        <circle r="24" fill="#E8A33D" />
        <circle r="17" fill="#F2C063" />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d="M0 -30 L5 -40 L-5 -40Z" fill="#E8A33D" transform={`rotate(${i * 45}) translate(0 -2) scale(1 1)`} />
        ))}
      </g>
      <rect x="118" y="110" width="154" height="10" fill="#E8A33D" />
      <rect x="104" y="120" width="182" height="12" fill="#C0522D" />
      <rect x="62" y="132" width="266" height="12" fill="#C0522D" />
      <rect x="0" y="144" width="390" height="16" fill="#C0522D" />
      <rect x="178" y="126" width="34" height="34" fill="#FBF5EC" opacity="0.25" />
    </svg>
  );
}

export default function Bienvenida() {
  const { sesion, cargando } = useSesion();
  const [acceso, setAcceso] = useState(false);
  if (!cargando && sesion) return <Navigate to={inicioDeRol(sesion.rol)} replace />;

  return (
    <div className="min-h-dvh flex flex-col muro-inca">
      <Paisaje />
      <main className="flex-1 max-w-md w-full mx-auto px-6 flex flex-col items-center text-center">
        <img src="/logo-mama-lucy.webp" alt="Logo de Mama Lucy: señora con pañuelo y olla de barro" className="w-40 h-40 -mt-4 rounded-full border-4 border-white shadow-xl bg-white object-cover" />
        <h1 className="mt-6 text-4xl font-extrabold tracking-wide">MAMA LUCY</h1>
        <p className="mt-1 text-cafe/75">Comida criolla · Sazón de casa</p>
        <div className="w-full my-6 border-y border-terracota/30 py-2 flex justify-around text-terracota">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Chakana key={i} className={`w-4 h-4 ${i % 3 === 1 ? "text-aji" : i % 3 === 2 ? "text-hierba" : ""}`} />
          ))}
        </div>
        <div className="w-full space-y-3">
          <Link to="/carta" className="flex w-full items-center justify-center py-4 text-lg rounded-2xl bg-terracota text-white font-semibold shadow-md hover:bg-terracota-oscuro transition">
            Ver la carta
          </Link>
          <Boton variante="secundario" className="w-full py-4 text-lg rounded-2xl border-2" onClick={() => setAcceso(true)}>
            Iniciar sesión
          </Boton>
        </div>
        <div className="w-full mt-10 mb-4 bg-white rounded-2xl shadow-sm overflow-hidden text-left">
          <div className="h-1.5 flex">
            <div className="flex-1 bg-terracota" /><div className="flex-1 bg-aji" /><div className="flex-1 bg-hierba" />
            <div className="flex-1 bg-terracota" /><div className="flex-1 bg-aji" /><div className="flex-1 bg-hierba" />
          </div>
          <div className="flex items-center gap-3 p-4">
            <div className="w-11 h-11 rounded-xl bg-hierba/10 grid place-items-center text-hierba">
              <Chakana className="w-6 h-6" />
            </div>
            <p className="font-medium">Ven 5 días y tu 6.º plato tiene 20 % de descuento</p>
          </div>
        </div>
        <Link to="/personal" className="mb-6 text-sm text-cafe/60 underline underline-offset-4 hover:text-terracota">
          Acceso del personal
        </Link>
      </main>
      <AccesoCliente abierto={acceso} onCerrar={() => setAcceso(false)} />
    </div>
  );
}

/** RF-10: registro e inicio de sesión del cliente con celular + PIN (sin correos ni esperas) */
function AccesoCliente({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { setSesion } = useSesion();
  const navegar = useNavigate();
  const [modo, setModo] = useState<"entrar" | "registro">("entrar");
  const [nombre, setNombre] = useState("");
  const [celular, setCelular] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  function cambiarModo(m: "entrar" | "registro") {
    setModo(m);
    setError("");
    setPin("");
    setPin2("");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (modo === "registro" && pin !== pin2) {
      setError("Los dos PIN no coinciden.");
      return;
    }
    setEnviando(true);
    try {
      const r = await api<{ sesion: Sesion }>(modo === "entrar" ? "/api/cliente/entrar" : "/api/cliente/registro", {
        cuerpo: modo === "entrar" ? { celular, pin } : { nombre, celular, pin },
      });
      setSesion(r.sesion);
      avisar(modo === "entrar" ? `¡Hola, ${r.sesion.nombre.split(" ")[0]}!` : "¡Cuenta creada! Este es tu QR.");
      navegar(modo === "entrar" ? "/visitas" : "/visitas#qr");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const campo = "w-full rounded-xl border border-cafe/20 bg-white px-4 py-3 outline-none focus:border-terracota focus:ring-2 focus:ring-terracota/20";
  const campoPin = `${campo} text-center text-xl tracking-[0.4em] font-semibold`;
  const soloNumeros = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={modo === "entrar" ? "Iniciar sesión" : "Crea tu cuenta"}>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-arena p-1 mb-4" role="tablist">
        {(["entrar", "registro"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={modo === m}
            onClick={() => cambiarModo(m)}
            className={`rounded-lg py-2 text-sm font-semibold transition ${modo === m ? "bg-white text-terracota shadow" : "text-cafe/60"}`}
          >
            {m === "entrar" ? "Ya tengo cuenta" : "Soy nuevo"}
          </button>
        ))}
      </div>
      <form onSubmit={enviar} className="space-y-4">
        {modo === "registro" && (
          <label className="block">
            <span className="text-sm font-medium">¿Cómo te llamas?</span>
            <input required autoComplete="name" maxLength={60} className={`${campo} mt-1`} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" />
          </label>
        )}
        <label className="block">
          <span className="text-sm font-medium">Celular</span>
          <div className="mt-1 flex items-center rounded-xl border border-cafe/20 bg-white focus-within:border-terracota focus-within:ring-2 focus-within:ring-terracota/20">
            <span className="pl-4 pr-2 text-cafe/60 font-medium">+51</span>
            <input
              type="tel"
              inputMode="numeric"
              required
              autoComplete="tel-national"
              className="w-full rounded-xl bg-transparent px-2 py-3 outline-none tracking-wider"
              value={celular}
              onChange={(e) => setCelular(soloNumeros(e.target.value, 9))}
              placeholder="987 654 321"
              pattern="9\d{8}"
              title="9 dígitos, empieza con 9"
            />
          </div>
        </label>
        <label className="block">
          <span className="text-sm font-medium">{modo === "entrar" ? "PIN" : "Elige un PIN (4 a 6 números)"}</span>
          <input type="password" inputMode="numeric" required autoComplete={modo === "entrar" ? "current-password" : "new-password"} className={`${campoPin} mt-1`} value={pin} onChange={(e) => setPin(soloNumeros(e.target.value, 6))} placeholder="••••" pattern="\d{4,6}" />
        </label>
        {modo === "registro" && (
          <label className="block">
            <span className="text-sm font-medium">Repite tu PIN</span>
            <input type="password" inputMode="numeric" required autoComplete="new-password" className={`${campoPin} mt-1`} value={pin2} onChange={(e) => setPin2(soloNumeros(e.target.value, 6))} placeholder="••••" pattern="\d{4,6}" />
          </label>
        )}
        {error && <MensajeError texto={error} />}
        <Boton type="submit" className="w-full py-3" cargando={enviando}>
          {modo === "entrar" ? "Entrar" : "Crear cuenta y ver mi QR"}
        </Boton>
        <p className="text-xs text-center text-cafe/60">
          {modo === "entrar" ? "¿Olvidaste tu PIN? Pídele al personal que lo restablezca en el local." : "Tu celular solo se usa para identificarte. No enviamos mensajes."}
        </p>
      </form>
    </Modal>
  );
}

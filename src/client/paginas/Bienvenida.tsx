import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api, type Sesion } from "../api";
import { Boton, Chakana, Icono, Modal, MensajeError, avisar } from "../componentes";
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

/** RF-10: registro e inicio de sesión con correo + código de un solo uso */
function AccesoCliente({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const { setSesion } = useSesion();
  const navegar = useNavigate();
  const [paso, setPaso] = useState<"correo" | "nombre" | "codigo">("correo");
  const [email, setEmail] = useState("");
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigoDemo, setCodigoDemo] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function pedirCodigo(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const r = await api<{ nuevo?: boolean; enviado?: boolean; codigoDemo?: string }>("/api/cliente/solicitar-codigo", {
        cuerpo: { email, nombre: paso === "nombre" ? nombre : undefined },
      });
      if (r.nuevo) setPaso("nombre");
      else {
        setCodigoDemo(r.codigoDemo ?? null);
        setPaso("codigo");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const r = await api<{ sesion: Sesion }>("/api/cliente/verificar", { cuerpo: { email, codigo } });
      setSesion(r.sesion);
      avisar(`¡Hola, ${r.sesion.nombre.split(" ")[0]}!`);
      navegar("/visitas");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const campo = "w-full rounded-xl border border-cafe/20 bg-white px-4 py-3 outline-none focus:border-terracota focus:ring-2 focus:ring-terracota/20";

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={paso === "nombre" ? "Crea tu cuenta" : "Iniciar sesión"}>
      {paso !== "codigo" ? (
        <form onSubmit={pedirCodigo} className="space-y-4">
          <p className="text-sm text-cafe/75">Te enviaremos un código de 6 dígitos a tu correo. No necesitas contraseña.</p>
          <label className="block">
            <span className="text-sm font-medium">Correo electrónico</span>
            <input type="email" required autoFocus autoComplete="email" className={`${campo} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} disabled={paso === "nombre"} placeholder="tucorreo@ejemplo.com" />
          </label>
          {paso === "nombre" && (
            <label className="block">
              <span className="text-sm font-medium">¿Cómo te llamas?</span>
              <input required autoFocus autoComplete="name" maxLength={60} className={`${campo} mt-1`} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" />
              <span className="text-xs text-cafe/60">Es la primera vez que vienes con este correo: crearemos tu cuenta.</span>
            </label>
          )}
          {error && <MensajeError texto={error} />}
          <Boton type="submit" className="w-full py-3" cargando={enviando}>
            Recibir código
          </Boton>
        </form>
      ) : (
        <form onSubmit={verificar} className="space-y-4">
          <p className="text-sm text-cafe/75">
            Escribe el código que enviamos a <strong>{email}</strong>. Vence en 10 minutos.
          </p>
          {codigoDemo && (
            <div className="rounded-xl bg-aji/15 border border-aji/40 px-4 py-3 text-sm flex items-center gap-2">
              <Icono nombre="science" />
              <span>
                Modo demo (sin correo): tu código es <strong className="tracking-widest">{codigoDemo}</strong>
              </span>
            </div>
          )}
          <input inputMode="numeric" pattern="\d{6}" maxLength={6} required autoFocus autoComplete="one-time-code" aria-label="Código de 6 dígitos" className={`${campo} text-center text-2xl tracking-[0.5em] font-semibold`} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} placeholder="••••••" />
          {error && <MensajeError texto={error} />}
          <Boton type="submit" className="w-full py-3" cargando={enviando}>
            Entrar
          </Boton>
          <button type="button" className="w-full text-sm text-terracota underline" onClick={() => { setPaso("correo"); setCodigo(""); setError(""); }}>
            Usar otro correo
          </button>
        </form>
      )}
    </Modal>
  );
}

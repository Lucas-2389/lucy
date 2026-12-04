import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api, type Sesion } from "../api";
import { Boton, Logo, MensajeError } from "../componentes";
import { inicioDeRol, useSesion } from "../sesion";

export default function AccesoPersonal() {
  const { sesion, cargando, setSesion } = useSesion();
  const navegar = useNavigate();
  const [usuario, setUsuario] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (!cargando && sesion && sesion.rol !== "cliente") return <Navigate to={inicioDeRol(sesion.rol)} replace />;

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    try {
      const r = await api<{ sesion: Sesion }>("/api/personal/login", { cuerpo: { usuario, pin } });
      setSesion(r.sesion);
      navegar(inicioDeRol(r.sesion.rol));
    } catch (err: any) {
      setError(err.message);
      setPin("");
    } finally {
      setEnviando(false);
    }
  }

  const campo = "w-full rounded-xl border border-cafe/20 bg-white px-4 py-3 outline-none focus:border-terracota focus:ring-2 focus:ring-terracota/20";
  return (
    <div className="min-h-dvh muro-inca grid place-items-center px-4">
      <div className="w-full max-w-sm bg-crema rounded-3xl shadow-xl overflow-hidden">
        <div className="tocapus" />
        <form onSubmit={entrar} className="p-6 space-y-4">
          <div className="flex flex-col items-center text-center gap-2">
            <Logo className="w-20 h-20" />
            <h1 className="text-2xl font-bold">Acceso del personal</h1>
            <p className="text-sm text-cafe/70">Mozos, cocina y administración</p>
          </div>
          {sesion?.rol === "cliente" && <p className="text-xs text-center text-cafe/60">Tienes abierta una sesión de cliente; al entrar se reemplazará.</p>}
          <label className="block">
            <span className="text-sm font-medium">Usuario</span>
            <input required autoFocus autoCapitalize="none" autoComplete="username" className={`${campo} mt-1`} value={usuario} onChange={(e) => setUsuario(e.target.value)} />
          </label>
          <label className="block">
            <span className="text-sm font-medium">PIN</span>
            <input required type="password" inputMode="numeric" autoComplete="current-password" maxLength={8} className={`${campo} mt-1 tracking-[0.4em]`} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
          </label>
          {error && <MensajeError texto={error} />}
          <Boton type="submit" className="w-full py-3" cargando={enviando}>
            Entrar
          </Boton>
          <Link to="/" className="block text-center text-sm text-cafe/60 underline">
            Volver a la carta
          </Link>
        </form>
      </div>
    </div>
  );
}

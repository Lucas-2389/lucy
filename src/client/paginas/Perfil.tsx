import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api";
import { Boton, Encabezado, Icono, MensajeError, NavCliente, Tarjeta, avisar } from "../componentes";
import { useSesion } from "../sesion";

export default function Perfil() {
  const { sesion, salir } = useSesion();
  const navegar = useNavigate();
  return (
    <div className="pb-28">
      <Encabezado />
      <main className="max-w-md mx-auto px-4 pt-6 space-y-4">
        <Tarjeta className="p-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-terracota/15 text-terracota grid place-items-center">
            <Icono nombre="person" className="text-[30px]" />
          </div>
          <div>
            <h1 className="text-xl font-bold">{sesion?.nombre}</h1>
            <p className="text-sm text-cafe/70">Cliente del Club del Sol Inca</p>
          </div>
        </Tarjeta>
        <Tarjeta className="p-5 text-sm text-cafe/80 space-y-2">
          <h2 className="font-titulo text-lg font-bold text-cafe">¿Cómo funciona?</h2>
          <p>1. Muestra tu QR al mozo cada vez que comas en Mama Lucy.</p>
          <p>2. Se cuenta una visita por día, cuando el mozo la valida.</p>
          <p>3. Tras 5 visitas, en la 6.ª tu consumo individual tiene 20 % de descuento. Luego el ciclo vuelve a empezar.</p>
        </Tarjeta>
        <CambiarPin />
        <Boton
          variante="peligro"
          className="w-full py-3"
          onClick={async () => {
            await salir();
            navegar("/");
          }}
        >
          <Icono nombre="logout" /> Cerrar sesión
        </Boton>
      </main>
      <NavCliente />
    </div>
  );
}

function CambiarPin() {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const campo = "w-full rounded-xl border border-cafe/20 bg-white px-4 py-2.5 text-center tracking-[0.4em] outline-none focus:border-terracota";
  if (!abierto)
    return (
      <Boton variante="secundario" className="w-full py-3" onClick={() => setAbierto(true)}>
        <Icono nombre="password" /> Cambiar mi PIN
      </Boton>
    );
  return (
    <Tarjeta className="p-5">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (f.get("nuevo") !== f.get("nuevo2")) return setError("Los PIN nuevos no coinciden.");
          setError("");
          setEnviando(true);
          try {
            await api("/api/cliente/pin", { cuerpo: { actual: f.get("actual"), nuevo: f.get("nuevo") } });
            avisar("PIN actualizado");
            setAbierto(false);
          } catch (err: any) {
            setError(err.message);
          } finally {
            setEnviando(false);
          }
        }}
      >
        <h2 className="font-titulo text-lg font-bold">Cambiar mi PIN</h2>
        <input name="actual" type="password" inputMode="numeric" required pattern="[0-9]{4,6}" maxLength={6} autoComplete="current-password" className={campo} placeholder="PIN actual" aria-label="PIN actual" />
        <input name="nuevo" type="password" inputMode="numeric" required pattern="[0-9]{4,6}" maxLength={6} autoComplete="new-password" className={campo} placeholder="PIN nuevo" aria-label="PIN nuevo" />
        <input name="nuevo2" type="password" inputMode="numeric" required pattern="[0-9]{4,6}" maxLength={6} autoComplete="new-password" className={campo} placeholder="Repite el PIN nuevo" aria-label="Repite el PIN nuevo" />
        {error && <MensajeError texto={error} />}
        <div className="flex gap-2">
          <Boton type="button" variante="fantasma" className="flex-1" onClick={() => setAbierto(false)}>Cancelar</Boton>
          <Boton type="submit" className="flex-1" cargando={enviando}>Guardar</Boton>
        </div>
      </form>
    </Tarjeta>
  );
}

import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Icono, Logo } from "./componentes";
import { useSesion } from "./sesion";

/** Barra superior común para mozo, cocina y administración */
export function BarraPersonal({ titulo, subtitulo, volver, children, ancho = "max-w-md" }: { titulo: string; subtitulo?: string; volver?: string; children?: ReactNode; ancho?: string }) {
  const { sesion, salir } = useSesion();
  const navegar = useNavigate();
  return (
    <header className="sticky top-0 z-30 bg-crema/95 backdrop-blur shadow-sm">
      <div className={`${ancho} mx-auto px-4 py-3 flex items-center gap-3`}>
        {volver ? (
          <Link to={volver} className="w-10 h-10 rounded-full bg-arena grid place-items-center shrink-0" aria-label="Volver">
            <Icono nombre="arrow_back" />
          </Link>
        ) : (
          <Logo className="w-10 h-10 shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold leading-tight truncate">{titulo}</h1>
          {subtitulo && <p className="text-xs text-cafe/70 truncate">{subtitulo}</p>}
        </div>
        {children}
        {sesion?.rol === "admin" && !volver && (
          <nav className="hidden sm:flex gap-1 text-sm">
            <Link className="px-2 py-1 rounded-lg hover:bg-arena" to="/mozo">Sala</Link>
            <Link className="px-2 py-1 rounded-lg hover:bg-arena" to="/cocina">Cocina</Link>
            <Link className="px-2 py-1 rounded-lg hover:bg-arena" to="/admin">Admin</Link>
          </nav>
        )}
        {!volver && (
          <button
            className="w-10 h-10 rounded-full hover:bg-arena grid place-items-center shrink-0"
            title={`Salir (${sesion?.nombre})`}
            aria-label="Cerrar sesión"
            onClick={async () => {
              await salir();
              navegar("/personal");
            }}
          >
            <Icono nombre="logout" />
          </button>
        )}
      </div>
      <div className="tocapus" />
    </header>
  );
}

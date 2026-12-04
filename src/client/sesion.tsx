import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import { api, type Sesion } from "./api";
import { Cargando } from "./componentes";

interface CtxSesion {
  sesion: Sesion | null;
  cargando: boolean;
  setSesion: (s: Sesion | null) => void;
  salir: () => Promise<void>;
}

const Ctx = createContext<CtxSesion>(null!);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    api<{ sesion: Sesion | null }>("/api/yo")
      .then((r) => setSesion(r.sesion))
      .catch(() => setSesion(null))
      .finally(() => setCargando(false));
  }, []);

  const salir = useCallback(async () => {
    await api("/api/salir", { metodo: "POST" }).catch(() => {});
    setSesion(null);
  }, []);

  return <Ctx.Provider value={{ sesion, cargando, setSesion, salir }}>{children}</Ctx.Provider>;
}

export const useSesion = () => useContext(Ctx);

export function inicioDeRol(rol: Sesion["rol"]): string {
  return { cliente: "/carta", mozo: "/mozo", cocinero: "/cocina", admin: "/admin" }[rol];
}

/** Protege una ruta: si no hay sesión con uno de los roles, redirige al acceso correspondiente. */
export function Protegida({ roles, children }: { roles: Sesion["rol"][]; children: ReactNode }) {
  const { sesion, cargando } = useSesion();
  if (cargando) return <Cargando />;
  if (!sesion) return <Navigate to={roles.includes("cliente") ? "/" : "/personal"} replace />;
  if (!roles.includes(sesion.rol)) return <Navigate to={inicioDeRol(sesion.rol)} replace />;
  return <>{children}</>;
}

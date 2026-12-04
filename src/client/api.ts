export class ErrorApi extends Error {
  constructor(public status: number, message: string, public datos: any = {}) {
    super(message);
  }
}

export async function api<T = any>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown; form?: FormData } = {}): Promise<T> {
  const init: RequestInit = { method: opciones.metodo ?? (opciones.cuerpo || opciones.form ? "POST" : "GET"), credentials: "same-origin" };
  if (opciones.form) init.body = opciones.form;
  else if (opciones.cuerpo !== undefined) {
    init.body = JSON.stringify(opciones.cuerpo);
    init.headers = { "Content-Type": "application/json" };
  }
  let r: Response;
  try {
    r = await fetch(ruta, init);
  } catch {
    throw new ErrorApi(0, "Sin conexión. Revisa tu internet e intenta de nuevo.");
  }
  const datos: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorApi(r.status, datos.error ?? "Ocurrió un error.", datos);
  return datos as T;
}

/** 1800 céntimos → "S/ 18.00" */
export function soles(centimos: number): string {
  return `S/ ${(centimos / 100).toFixed(2)}`;
}

/** Fecha y hora guardadas en UTC por D1 → hora local */
export function fechaHora(utc: string | null | undefined): string {
  if (!utc) return "—";
  const d = new Date(utc.replace(" ", "T") + "Z");
  return d.toLocaleString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function hora(utc: string | null | undefined): string {
  if (!utc) return "—";
  return new Date(utc.replace(" ", "T") + "Z").toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }).replace(/\s/g, " ");
}

export function fechaCorta(yyyyMmDd: string): string {
  const [a, m, d] = yyyyMmDd.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
}

export function minutosDesde(utc: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(utc.replace(" ", "T") + "Z").getTime()) / 60000));
}

export interface Plato {
  id: number;
  categoria_id: number;
  nombre: string;
  descripcion: string;
  precio: number;
  disponible: number;
  destacado: number;
  foto: string | null;
}
export interface Categoria {
  id: number;
  nombre: string;
  orden: number;
}
export interface Sesion {
  uid: number;
  rol: "cliente" | "mozo" | "cocinero" | "admin";
  nombre: string;
}

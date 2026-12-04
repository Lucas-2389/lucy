import type { Context } from "hono";

export type Rol = "cliente" | "mozo" | "cocinero" | "admin";

export interface Sesion {
  uid: number;
  rol: Rol;
  nombre: string;
}

export interface Bindings {
  DB: D1Database;
  FOTOS: R2Bucket;
  SESIONES: KVNamespace;
  ASSETS: Fetcher;
  MODO_DEMO?: string;
}

export type AppEnv = { Bindings: Bindings; Variables: { sesion: Sesion } };
export type Ctx = Context<AppEnv>;

/** Reglas de fidelización */
export const VISITAS_PARA_DESCUENTO = 5;
export const PORCENTAJE_DESCUENTO = 20;

/** Fecha de hoy en Lima (UTC-5, sin horario de verano) como YYYY-MM-DD */
export function hoyLima(ahora = Date.now()): string {
  return new Date(ahora - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function descuentoDe(consumo: number): number {
  return Math.round((consumo * PORCENTAJE_DESCUENTO) / 100);
}

export async function sha256(texto: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const ITERACIONES_PIN = 100_000; // máximo que admite PBKDF2 en Workers

function aHex(buf: ArrayBuffer | Uint8Array): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pbkdf2(pin: string, sal: Uint8Array<ArrayBuffer>, iteraciones: number): Promise<string> {
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteraciones }, clave, 256);
  return aHex(bits);
}

/** PIN del personal: PBKDF2-SHA256 con sal individual. Formato: pbkdf2$iteraciones$sal$hash */
export async function hashPin(pin: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERACIONES_PIN}$${aHex(sal)}$${await pbkdf2(pin, sal, ITERACIONES_PIN)}`;
}

export async function verificarPin(usuario: string, pin: string, guardado: string): Promise<boolean> {
  if (guardado.startsWith("pbkdf2$")) {
    const [, it, salHex, hash] = guardado.split("$");
    const sal = new Uint8Array(salHex.match(/../g)!.map((h) => parseInt(h, 16)));
    return (await pbkdf2(pin, sal, Number(it))) === hash;
  }
  // Formato anterior de los datos de prueba: SHA-256(usuario:pin)
  return (await sha256(`${usuario}:${pin}`)) === guardado;
}

export function tokenAleatorio(bytes = 24): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function codigoQr(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase()
    .slice(0, 6) || "CLIENTE";
  const alfabeto = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint8Array(6));
  return `ML-${base}-${[...r].map((b) => alfabeto[b % alfabeto.length]).join("")}`;
}

export function codigoAcceso(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return n.toString().padStart(6, "0");
}

export class ErrorApi extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 422 | 429, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export function falla(status: 400 | 401 | 403 | 404 | 409 | 422 | 429, mensaje: string, extra?: Record<string, unknown>): never {
  throw new ErrorApi(status, mensaje, extra);
}

export function entero(v: unknown, campo: string): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n)) falla(400, `El campo "${campo}" debe ser un número entero.`);
  return n;
}

export function texto(v: unknown, campo: string, { max = 200, requerido = true } = {}): string {
  if (v == null || v === "") {
    if (requerido) falla(400, `Falta el campo "${campo}".`);
    return "";
  }
  if (typeof v !== "string") falla(400, `El campo "${campo}" debe ser texto.`);
  const t = v.trim();
  if (requerido && !t) falla(400, `Falta el campo "${campo}".`);
  if (t.length > max) falla(400, `El campo "${campo}" es demasiado largo (máx. ${max}).`);
  return t;
}

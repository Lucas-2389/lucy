import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import {
  type AppEnv,
  type Ctx,
  type Rol,
  type Sesion,
  ErrorApi,
  falla,
  entero,
  texto,
  hoyLima,
  hashPin,
  verificarPin,
  tokenAleatorio,
  codigoQr,
  descuentoDe,
  VISITAS_PARA_DESCUENTO,
  PORCENTAJE_DESCUENTO,
} from "./lib";
import { progresoCliente, consumoComensal, cuentaAtencion } from "./fidelizacion";

const app = new Hono<AppEnv>();
const COOKIE = "ml_sesion";
const DURACION_SESION = 60 * 60 * 24 * 7; // 7 días

app.onError((err, c) => {
  if (err instanceof ErrorApi) return c.json({ error: err.message, ...err.extra }, err.status);
  console.error(err);
  return c.json({ error: "Ocurrió un error inesperado. Intenta de nuevo." }, 500);
});

// ───────────────────────── Sesiones (KV) ─────────────────────────

async function crearSesion(c: Ctx, s: Sesion) {
  const token = tokenAleatorio();
  await c.env.SESIONES.put(`s:${token}`, JSON.stringify(s), { expirationTtl: DURACION_SESION });
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: new URL(c.req.url).protocol === "https:",
    path: "/",
    maxAge: DURACION_SESION,
  });
}

/**
 * Lee la sesión de KV y la confirma contra D1: si el usuario fue desactivado o cambió de rol,
 * la sesión deja de valer al instante (no hay que esperar a que venza).
 */
async function leerSesion(c: Ctx): Promise<Sesion | null> {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const s = await c.env.SESIONES.get<Sesion>(`s:${token}`, "json");
  if (!s) return null;
  const u = await c.env.DB.prepare(`SELECT nombre, rol, activo FROM usuarios WHERE id = ?`)
    .bind(s.uid)
    .first<{ nombre: string; rol: Rol; activo: number }>();
  if (!u || !u.activo || u.rol !== s.rol) {
    await c.env.SESIONES.delete(`s:${token}`);
    return null;
  }
  return { ...s, nombre: u.nombre };
}

function requiere(...roles: Rol[]) {
  return async (c: Ctx, next: () => Promise<void>) => {
    const s = await leerSesion(c);
    if (!s) falla(401, "Inicia sesión para continuar.");
    if (!roles.includes(s.rol)) falla(403, "No tienes permiso para esta acción.");
    c.set("sesion", s);
    await next();
  };
}

/** Celular peruano: 9 dígitos que empiezan con 9. Acepta espacios, guiones y el prefijo +51. */
function celularDe(v: unknown): string {
  const d = texto(v, "celular", { max: 20 }).replace(/[\s\-()]/g, "").replace(/^\+?51(?=9\d{8}$)/, "");
  if (!/^9\d{8}$/.test(d)) falla(400, "Escribe un celular válido de 9 dígitos (empieza con 9).");
  return d;
}

/** PIN del cliente: de 4 a 6 dígitos */
function pinClienteDe(v: unknown, campo = "PIN"): string {
  const p = texto(v, campo, { max: 6 });
  if (!/^\d{4,6}$/.test(p)) falla(400, `El ${campo} debe tener de 4 a 6 números.`);
  return p;
}

const MAX_INTENTOS_PIN = 5;
const BLOQUEO_PIN_SEG = 15 * 60;
const PERSONAL_SALA: Rol[] = ["mozo", "admin"];
const PERSONAL_COCINA: Rol[] = ["cocinero", "admin"];

/** Límite de intentos por cuenta (KV): tras 5 fallos, bloqueo de 15 minutos */
async function comprobarBloqueo(c: Ctx, clave: string, mensaje: string): Promise<number> {
  const intentos = Number((await c.env.SESIONES.get(clave)) ?? 0);
  if (intentos >= MAX_INTENTOS_PIN) falla(429, mensaje);
  return intentos;
}

// ───────────────────────── Autenticación ─────────────────────────

app.get("/api/yo", async (c) => c.json({ sesion: await leerSesion(c) }));

app.post("/api/salir", async (c) => {
  const token = getCookie(c, COOKIE);
  if (token) await c.env.SESIONES.delete(`s:${token}`);
  deleteCookie(c, COOKIE, { path: "/" });
  return c.json({ ok: true });
});

/** RF-10: registro del cliente con nombre, celular y PIN. Entra en el acto, sin esperar correos ni SMS. */
app.post("/api/cliente/registro", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const nombre = texto(b.nombre, "nombre", { max: 60 });
  const celular = celularDe(b.celular);
  const pin = pinClienteDe(b.pin);
  const existe = await c.env.DB.prepare(`SELECT id FROM usuarios WHERE celular = ?`).bind(celular).first();
  if (existe) falla(409, "Ese celular ya tiene una cuenta. Usa «Ya tengo cuenta» para entrar.");
  const u = await c.env.DB.prepare(
    `INSERT INTO usuarios (nombre, celular, pin_hash, rol, qr_token) VALUES (?, ?, ?, 'cliente', ?)
     ON CONFLICT(celular) DO NOTHING RETURNING id`,
  )
    .bind(nombre, celular, await hashPin(pin), codigoQr(nombre))
    .first<{ id: number }>();
  if (!u) falla(409, "Ese celular ya tiene una cuenta. Usa «Ya tengo cuenta» para entrar.");
  const s: Sesion = { uid: u.id, rol: "cliente", nombre };
  await crearSesion(c, s);
  return c.json({ sesion: s }, 201);
});

/** RF-10: el cliente entra con celular + PIN */
app.post("/api/cliente/entrar", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const celular = celularDe(b.celular);
  const pin = texto(b.pin, "PIN", { max: 6 });
  const clave = `pinc:${celular}`;
  const intentos = await comprobarBloqueo(c, clave, "Demasiados intentos fallidos. Espera 15 minutos o pide en el local que restablezcan tu PIN.");
  const u = await c.env.DB.prepare(
    `SELECT id, nombre, pin_hash FROM usuarios WHERE celular = ? AND rol = 'cliente' AND activo = 1`,
  )
    .bind(celular)
    .first<{ id: number; nombre: string; pin_hash: string | null }>();
  const valido = u?.pin_hash ? await verificarPin(celular, pin, u.pin_hash) : false;
  if (!u || !valido) {
    await c.env.SESIONES.put(clave, String(intentos + 1), { expirationTtl: BLOQUEO_PIN_SEG });
    falla(401, "Celular o PIN incorrecto.");
  }
  await c.env.SESIONES.delete(clave);
  if (!u.pin_hash!.startsWith("pbkdf2$")) {
    await c.env.DB.prepare(`UPDATE usuarios SET pin_hash = ? WHERE id = ?`).bind(await hashPin(pin), u.id).run();
  }
  const s: Sesion = { uid: u.id, rol: "cliente", nombre: u.nombre };
  await crearSesion(c, s);
  return c.json({ sesion: s });
});

/** El cliente cambia su PIN desde su perfil */
app.post("/api/cliente/pin", requiere("cliente"), async (c) => {
  const s = c.get("sesion");
  const b = await c.req.json().catch(() => ({}));
  const actual = texto(b.actual, "PIN actual", { max: 6 });
  const nuevo = pinClienteDe(b.nuevo, "PIN nuevo");
  const clave = `pinc:uid:${s.uid}`;
  const intentos = await comprobarBloqueo(c, clave, "Demasiados intentos. Espera 15 minutos.");
  const u = await c.env.DB.prepare(`SELECT celular, pin_hash FROM usuarios WHERE id = ?`)
    .bind(s.uid)
    .first<{ celular: string; pin_hash: string | null }>();
  if (!u?.pin_hash || !(await verificarPin(u.celular, actual, u.pin_hash))) {
    await c.env.SESIONES.put(clave, String(intentos + 1), { expirationTtl: BLOQUEO_PIN_SEG });
    falla(400, "El PIN actual no es correcto.");
  }
  await c.env.SESIONES.delete(clave);
  await c.env.DB.prepare(`UPDATE usuarios SET pin_hash = ? WHERE id = ?`).bind(await hashPin(nuevo), s.uid).run();
  return c.json({ ok: true });
});

app.post("/api/personal/login", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const usuario = texto(b.usuario, "usuario", { max: 40 }).toLowerCase();
  const pin = texto(b.pin, "PIN", { max: 12 });
  const claveIntentos = `pin:${usuario}`;
  const intentos = await comprobarBloqueo(c, claveIntentos, "Demasiados intentos fallidos. Espera 15 minutos o pide a administración que cambie tu PIN.");
  const u = await c.env.DB.prepare(
    `SELECT id, nombre, rol, pin_hash FROM usuarios WHERE usuario = ? AND rol <> 'cliente' AND activo = 1`,
  )
    .bind(usuario)
    .first<{ id: number; nombre: string; rol: Rol; pin_hash: string }>();
  const valido = u ? await verificarPin(usuario, pin, u.pin_hash) : false;
  if (!u || !valido) {
    await c.env.SESIONES.put(claveIntentos, String(intentos + 1), { expirationTtl: BLOQUEO_PIN_SEG });
    falla(401, "Usuario o PIN incorrecto.");
  }
  await c.env.SESIONES.delete(claveIntentos);
  // Los PIN antiguos (SHA-256 simple) se migran a PBKDF2 al primer acceso correcto
  if (!u.pin_hash.startsWith("pbkdf2$")) {
    await c.env.DB.prepare(`UPDATE usuarios SET pin_hash = ? WHERE id = ?`).bind(await hashPin(pin), u.id).run();
  }
  const s: Sesion = { uid: u.id, rol: u.rol, nombre: u.nombre };
  await crearSesion(c, s);
  return c.json({ sesion: s });
});

// ───────────────────────── Carta (RF-01) ─────────────────────────

const fotoUrl = (key: string | null) => (key ? `/fotos/${key}` : null);

app.get("/api/carta", async (c) => {
  const [cats, platos] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT id, nombre, orden FROM categorias ORDER BY orden`),
    c.env.DB.prepare(
      `SELECT id, categoria_id, nombre, descripcion, precio, disponible, destacado, foto_key FROM platos ORDER BY orden, id`,
    ),
  ]);
  return c.json({
    categorias: cats.results,
    platos: (platos.results as any[]).map((p) => ({ ...p, foto: fotoUrl(p.foto_key) })),
  });
});

/** Fotos de los platos servidas desde R2 */
app.get("/fotos/*", async (c) => {
  const key = decodeURIComponent(c.req.path.slice("/fotos/".length));
  const obj = await c.env.FOTOS.get(key);
  if (!obj) return c.notFound();
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set("etag", obj.httpEtag);
  h.set("cache-control", "public, max-age=3600");
  return new Response(obj.body, { headers: h });
});

// ───────────────────────── Cliente ─────────────────────────

app.get("/api/cliente/progreso", requiere("cliente"), async (c) => {
  const s = c.get("sesion");
  const u = await c.env.DB.prepare(`SELECT nombre, celular, qr_token FROM usuarios WHERE id = ?`)
    .bind(s.uid)
    .first<{ nombre: string; celular: string; qr_token: string }>();
  const hoy = await c.env.DB.prepare(
    `SELECT estado FROM visitas WHERE cliente_id = ? AND fecha = ? AND estado <> 'cancelada'`,
  )
    .bind(s.uid, hoyLima())
    .first<{ estado: string }>();
  return c.json({ cliente: u, progreso: await progresoCliente(c.env.DB, s.uid), visitaHoy: hoy?.estado ?? null });
});

// ───────────────────────── Mozo: mesas y atenciones (RF-02) ─────────────────────────

app.get("/api/mesas", requiere(...PERSONAL_SALA), async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT m.id, m.numero, m.zona,
            a.id AS atencion_id, a.abierta_en, u.nombre AS mozo,
            (SELECT COUNT(*) FROM comensales WHERE atencion_id = a.id) AS comensales,
            (SELECT COALESCE(SUM(cantidad * precio), 0) FROM items WHERE atencion_id = a.id) AS total,
            (SELECT COUNT(*) FROM comandas WHERE atencion_id = a.id AND estado = 'lista') AS listas,
            (SELECT COUNT(*) FROM comandas WHERE atencion_id = a.id AND estado IN ('pendiente','preparacion')) AS en_cocina
     FROM mesas m
     LEFT JOIN atenciones a ON a.mesa_id = m.id AND a.estado = 'abierta'
     LEFT JOIN usuarios u ON u.id = a.mozo_id
     ORDER BY m.numero`,
  ).all();
  return c.json({ mesas: results });
});

app.post("/api/atenciones", requiere(...PERSONAL_SALA), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const mesaId = entero(b.mesa_id, "mesa");
  const n = entero(b.comensales ?? 1, "comensales");
  if (n < 1 || n > 20) falla(400, "Indica entre 1 y 20 comensales.");
  const mesa = await c.env.DB.prepare(`SELECT id FROM mesas WHERE id = ?`).bind(mesaId).first();
  if (!mesa) falla(404, "La mesa no existe.");
  let id: number;
  try {
    const r = await c.env.DB.prepare(`INSERT INTO atenciones (mesa_id, mozo_id) VALUES (?, ?) RETURNING id`)
      .bind(mesaId, c.get("sesion").uid)
      .first<{ id: number }>();
    id = r!.id;
  } catch {
    falla(409, "Esta mesa ya tiene una atención abierta.");
  }
  await c.env.DB.batch(
    Array.from({ length: n }, (_, i) =>
      c.env.DB.prepare(`INSERT INTO comensales (atencion_id, numero) VALUES (?, ?)`).bind(id, i + 1),
    ),
  );
  return c.json({ id }, 201);
});

async function atencionAbierta(db: D1Database, id: number) {
  const a = await db.prepare(`SELECT id, estado FROM atenciones WHERE id = ?`).bind(id).first<{ id: number; estado: string }>();
  if (!a) falla(404, "La atención no existe.");
  if (a.estado !== "abierta") falla(409, "Esta atención ya está cerrada.");
  return a;
}

app.get("/api/atenciones/:id", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  const a = await c.env.DB.prepare(
    `SELECT a.id, a.estado, a.abierta_en, a.cerrada_en, m.numero AS mesa, m.zona, u.nombre AS mozo
     FROM atenciones a JOIN mesas m ON m.id = a.mesa_id JOIN usuarios u ON u.id = a.mozo_id WHERE a.id = ?`,
  )
    .bind(id)
    .first();
  if (!a) falla(404, "La atención no existe.");
  const [items, comandas] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT i.id, i.comensal_id, i.plato_id, p.nombre AS plato, i.cantidad, i.precio, i.observacion, i.comanda_id,
              co.estado AS comanda_estado
       FROM items i JOIN platos p ON p.id = i.plato_id LEFT JOIN comandas co ON co.id = i.comanda_id
       WHERE i.atencion_id = ? ORDER BY i.id`,
    ).bind(id),
    c.env.DB.prepare(`SELECT id, estado, enviada_en, actualizada_en FROM comandas WHERE atencion_id = ? ORDER BY id`).bind(id),
  ]);
  return c.json({ atencion: a, items: items.results, comandas: comandas.results, cuenta: await cuentaAtencion(c.env.DB, id) });
});

app.post("/api/atenciones/:id/comensales", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await atencionAbierta(c.env.DB, id);
  const r = await c.env.DB.prepare(
    `INSERT INTO comensales (atencion_id, numero)
     VALUES (?, (SELECT COALESCE(MAX(numero), 0) + 1 FROM comensales WHERE atencion_id = ?)) RETURNING id`,
  )
    .bind(id, id)
    .first<{ id: number }>();
  return c.json({ id: r!.id }, 201);
});

app.patch("/api/comensales/:id", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  const b = await c.req.json().catch(() => ({}));
  const nombre = texto(b.nombre, "nombre", { max: 40, requerido: false }) || null;
  await c.env.DB.prepare(`UPDATE comensales SET nombre = ? WHERE id = ?`).bind(nombre, id).run();
  return c.json({ ok: true });
});

app.post("/api/atenciones/:id/items", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await atencionAbierta(c.env.DB, id);
  const b = await c.req.json().catch(() => ({}));
  const comensalId = entero(b.comensal_id, "comensal");
  const platoId = entero(b.plato_id, "plato");
  const cantidad = entero(b.cantidad ?? 1, "cantidad");
  if (cantidad < 1 || cantidad > 50) falla(400, "Cantidad no válida.");
  const observacion = texto(b.observacion, "observación", { max: 140, requerido: false });
  const com = await c.env.DB.prepare(`SELECT id FROM comensales WHERE id = ? AND atencion_id = ?`).bind(comensalId, id).first();
  if (!com) falla(400, "El comensal no pertenece a esta mesa.");
  const plato = await c.env.DB.prepare(`SELECT precio, disponible FROM platos WHERE id = ?`).bind(platoId).first<{ precio: number; disponible: number }>();
  if (!plato) falla(404, "El plato no existe.");
  if (!plato.disponible) falla(409, "Este plato está agotado.");
  // Si ya hay el mismo plato sin enviar para ese comensal y sin observación, sumamos la cantidad
  const igual = await c.env.DB.prepare(
    `SELECT id FROM items WHERE comensal_id = ? AND plato_id = ? AND comanda_id IS NULL AND observacion = ?`,
  )
    .bind(comensalId, platoId, observacion)
    .first<{ id: number }>();
  if (igual) {
    await c.env.DB.prepare(`UPDATE items SET cantidad = cantidad + ? WHERE id = ?`).bind(cantidad, igual.id).run();
    return c.json({ id: igual.id });
  }
  const r = await c.env.DB.prepare(
    `INSERT INTO items (atencion_id, comensal_id, plato_id, cantidad, precio, observacion) VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(id, comensalId, platoId, cantidad, plato.precio, observacion)
    .first<{ id: number }>();
  return c.json({ id: r!.id }, 201);
});

async function itemEditable(db: D1Database, id: number) {
  const it = await db.prepare(
    `SELECT i.id, i.comanda_id, a.estado FROM items i JOIN atenciones a ON a.id = i.atencion_id WHERE i.id = ?`,
  )
    .bind(id)
    .first<{ id: number; comanda_id: number | null; estado: string }>();
  if (!it) falla(404, "El plato no existe en el pedido.");
  if (it.estado !== "abierta") falla(409, "Esta atención ya está cerrada.");
  if (it.comanda_id) falla(409, "Este plato ya se envió a cocina; no se puede cambiar.");
}

app.patch("/api/items/:id", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await itemEditable(c.env.DB, id);
  const b = await c.req.json().catch(() => ({}));
  if (b.cantidad !== undefined) {
    const cantidad = entero(b.cantidad, "cantidad");
    if (cantidad < 1 || cantidad > 50) falla(400, "Cantidad no válida.");
    await c.env.DB.prepare(`UPDATE items SET cantidad = ? WHERE id = ?`).bind(cantidad, id).run();
  }
  if (b.observacion !== undefined) {
    await c.env.DB.prepare(`UPDATE items SET observacion = ? WHERE id = ?`)
      .bind(texto(b.observacion, "observación", { max: 140, requerido: false }), id)
      .run();
  }
  return c.json({ ok: true });
});

app.delete("/api/items/:id", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await itemEditable(c.env.DB, id);
  await c.env.DB.prepare(`DELETE FROM items WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});

/** RF-03: envía a cocina los platos que aún no se enviaron.
 *  Crear la comanda y asignarle los platos ocurre en un solo lote (transacción): dos envíos simultáneos
 *  no pueden dejar una comanda vacía. */
app.post("/api/atenciones/:id/comanda", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await atencionAbierta(c.env.DB, id);
  const [, asignados] = await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO comandas (atencion_id)
       SELECT ? WHERE EXISTS (SELECT 1 FROM items WHERE atencion_id = ? AND comanda_id IS NULL)
                  AND EXISTS (SELECT 1 FROM atenciones WHERE id = ? AND estado = 'abierta')`,
    ).bind(id, id, id),
    c.env.DB.prepare(
      `UPDATE items SET comanda_id = (SELECT MAX(id) FROM comandas WHERE atencion_id = ?)
       WHERE atencion_id = ? AND comanda_id IS NULL`,
    ).bind(id, id),
  ]);
  if (!asignados.meta.changes) falla(400, "No hay platos nuevos para enviar.");
  const com = await c.env.DB.prepare(`SELECT MAX(id) AS id FROM comandas WHERE atencion_id = ?`).bind(id).first<{ id: number }>();
  return c.json({ id: com!.id }, 201);
});

/** RF-05: el mozo marca la comanda como entregada */
app.post("/api/comandas/:id/entregada", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  const r = await c.env.DB.prepare(
    `UPDATE comandas SET estado = 'entregada', actualizada_en = datetime('now') WHERE id = ? AND estado = 'lista'`,
  )
    .bind(id)
    .run();
  if (r.meta.changes !== 1) falla(409, "La comanda todavía no está lista o ya fue entregada.");
  return c.json({ ok: true });
});

/** RF-05: avisos "listo" para el mozo (se consulta cada pocos segundos) */
app.get("/api/avisos", requiere(...PERSONAL_SALA), async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT co.id, co.atencion_id, co.actualizada_en, m.numero AS mesa, a.mozo_id
     FROM comandas co JOIN atenciones a ON a.id = co.atencion_id JOIN mesas m ON m.id = a.mesa_id
     WHERE co.estado = 'lista' AND a.estado = 'abierta' ORDER BY co.actualizada_en`,
  ).all<{ mozo_id: number }>();
  const uid = c.get("sesion").uid;
  return c.json({ avisos: results.map((r) => ({ ...r, mio: r.mozo_id === uid })) });
});

// ───────────────────────── Fidelización: QR y validación (RF-06/07/08) ─────────────────────────

app.post("/api/atenciones/:id/escanear", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await atencionAbierta(c.env.DB, id);
  const b = await c.req.json().catch(() => ({}));
  const comensalId = entero(b.comensal_id, "comensal");
  const token = texto(b.qr, "código QR", { max: 80 }).toUpperCase();

  const com = await c.env.DB.prepare(`SELECT id, nombre, cliente_id FROM comensales WHERE id = ? AND atencion_id = ?`)
    .bind(comensalId, id)
    .first<{ id: number; nombre: string | null; cliente_id: number | null }>();
  if (!com) falla(400, "El comensal no pertenece a esta mesa.");

  const cli = await c.env.DB.prepare(`SELECT id, nombre FROM usuarios WHERE qr_token = ? AND rol = 'cliente' AND activo = 1`)
    .bind(token)
    .first<{ id: number; nombre: string }>();
  if (!cli) falla(404, "Código QR no reconocido.");
  if (com.cliente_id && com.cliente_id !== cli.id) {
    falla(409, "Este comensal ya está vinculado a otro cliente. Elige otro comensal o agrega uno nuevo.");
  }

  const otro = await c.env.DB.prepare(`SELECT numero FROM comensales WHERE atencion_id = ? AND cliente_id = ? AND id <> ?`)
    .bind(id, cli.id, comensalId)
    .first<{ numero: number }>();
  if (otro) falla(409, `${cli.nombre} ya está vinculado al comensal ${otro.numero} de esta mesa.`);

  const fecha = hoyLima();
  const previa = await c.env.DB.prepare(
    `SELECT v.id, v.estado, v.atencion_id, v.validada_en, u.nombre AS por
     FROM visitas v LEFT JOIN usuarios u ON u.id = v.validada_por
     WHERE v.cliente_id = ? AND v.fecha = ? AND v.estado <> 'cancelada'`,
  )
    .bind(cli.id, fecha)
    .first<{ id: number; estado: string; atencion_id: number; validada_en: string; por: string }>();

  let visitaId: number;
  if (previa?.estado === "validada") {
    falla(409, "Ya validado", { yaValidado: true, cliente: cli.nombre, validada_en: previa.validada_en, por: previa.por });
  } else if (previa && previa.atencion_id !== id) {
    falla(409, `${cli.nombre} ya tiene una visita registrada hoy en otra mesa.`);
  } else if (previa) {
    visitaId = previa.id;
    await c.env.DB.prepare(`UPDATE visitas SET comensal_id = ? WHERE id = ? AND estado = 'pendiente'`).bind(comensalId, visitaId).run();
  } else {
    // El índice único (cliente_id, fecha) impide dos visitas del mismo día aunque dos mozos escaneen a la vez
    const r = await c.env.DB.prepare(
      `INSERT INTO visitas (cliente_id, atencion_id, comensal_id, fecha, escaneada_por)
       VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id`,
    )
      .bind(cli.id, id, comensalId, fecha, c.get("sesion").uid)
      .first<{ id: number }>();
    if (!r) falla(409, "Ya validado", { yaValidado: true, cliente: cli.nombre });
    visitaId = r.id;
  }

  await c.env.DB.prepare(`UPDATE comensales SET cliente_id = ?, nombre = COALESCE(nombre, ?) WHERE id = ?`)
    .bind(cli.id, cli.nombre.split(" ")[0], comensalId)
    .run();

  const progreso = await progresoCliente(c.env.DB, cli.id);
  const consumo = await consumoComensal(c.env.DB, comensalId);
  return c.json({
    visita_id: visitaId!,
    cliente: { id: cli.id, nombre: cli.nombre },
    progreso: { enCiclo: progreso.enCiclo, meta: progreso.meta, tieneDescuento: progreso.tieneDescuento, totalValidadas: progreso.totalValidadas },
    consumo,
    descuento: progreso.tieneDescuento ? descuentoDe(consumo) : 0,
  });
});

// Visitas validadas del ciclo actual del cliente (las posteriores a su último canje), calculadas en SQL
const SQL_CICLO = `(SELECT COUNT(*) FROM visitas x
  WHERE x.cliente_id = visitas.cliente_id AND x.estado = 'validada' AND x.canje = 0
    AND NOT EXISTS (SELECT 1 FROM visitas y
      WHERE y.cliente_id = x.cliente_id AND y.estado = 'validada' AND y.canje = 1
        AND (y.validada_en > x.validada_en OR (y.validada_en = x.validada_en AND y.id > x.id))))`;
const SQL_CONSUMO = `(SELECT COALESCE(SUM(cantidad * precio), 0) FROM items WHERE comensal_id = visitas.comensal_id)`;

/**
 * RF-07: confirma la validación en UNA sola sentencia (D1 las ejecuta de forma atómica):
 * - solo si la visita sigue pendiente y la atención sigue abierta (si dos empleados confirman a la vez, solo uno gana);
 * - el ciclo y el canje se calculan dentro de la misma sentencia, así dos visitas del mismo cliente
 *   no pueden usar el mismo ciclo;
 * - una visita sin consumo no cuenta.
 */
app.post("/api/visitas/:id/validar", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  const r = await c.env.DB.prepare(
    `UPDATE visitas SET
       estado = 'validada', validada_por = ?, validada_en = datetime('now'),
       canje = CASE WHEN ${SQL_CICLO} >= ${VISITAS_PARA_DESCUENTO} THEN 1 ELSE 0 END,
       consumo = ${SQL_CONSUMO},
       descuento = CASE WHEN ${SQL_CICLO} >= ${VISITAS_PARA_DESCUENTO}
                        THEN CAST(ROUND(${SQL_CONSUMO} * ${PORCENTAJE_DESCUENTO} / 100.0) AS INTEGER) ELSE 0 END
     WHERE id = ? AND estado = 'pendiente'
       AND EXISTS (SELECT 1 FROM atenciones a WHERE a.id = visitas.atencion_id AND a.estado = 'abierta')
       AND ${SQL_CONSUMO} > 0
     RETURNING canje, consumo, descuento, cliente_id`,
  )
    .bind(c.get("sesion").uid, id)
    .first<{ canje: number; consumo: number; descuento: number; cliente_id: number }>();

  if (!r) {
    const v = await c.env.DB.prepare(
      `SELECT v.estado, a.estado AS atencion_estado,
              (SELECT COALESCE(SUM(cantidad * precio), 0) FROM items WHERE comensal_id = v.comensal_id) AS consumo
       FROM visitas v JOIN atenciones a ON a.id = v.atencion_id WHERE v.id = ?`,
    )
      .bind(id)
      .first<{ estado: string; atencion_estado: string; consumo: number }>();
    if (!v) falla(404, "La visita no existe.");
    if (v.estado === "validada") falla(409, "Ya validado", { yaValidado: true });
    if (v.estado === "pendiente" && v.atencion_estado === "abierta" && v.consumo <= 0) {
      falla(409, "Agrega al menos un plato a este comensal antes de validar su visita.");
    }
    falla(409, "Esta visita ya no se puede validar.");
  }

  const progreso = await progresoCliente(c.env.DB, r.cliente_id);
  return c.json({
    ok: true,
    canje: !!r.canje,
    descuento: r.descuento,
    visitasEnCiclo: progreso.enCiclo,
    meta: progreso.meta,
  });
});

/** Cobro en el local. Primero se cierra la atención (condicional) y recién después se calcula la cuenta:
 *  así ninguna validación puede colarse entre el cálculo y el cierre. */
app.post("/api/atenciones/:id/cobrar", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await atencionAbierta(c.env.DB, id);
  const sinEnviar = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM items WHERE atencion_id = ? AND comanda_id IS NULL`)
    .bind(id)
    .first<{ n: number }>();
  if (sinEnviar?.n) falla(409, "Hay platos sin enviar a cocina. Envíalos o quítalos antes de cobrar.");
  const enCocina = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM comandas WHERE atencion_id = ? AND estado IN ('pendiente','preparacion','lista')`,
  )
    .bind(id)
    .first<{ n: number }>();
  if (enCocina?.n) falla(409, "Hay comandas sin entregar. Márcalas como entregadas antes de cobrar.");

  const cierre = await c.env.DB.prepare(
    `UPDATE atenciones SET estado = 'cobrada', cerrada_en = datetime('now')
     WHERE id = ? AND estado = 'abierta'
       AND NOT EXISTS (SELECT 1 FROM items WHERE atencion_id = ? AND comanda_id IS NULL)
       AND NOT EXISTS (SELECT 1 FROM comandas WHERE atencion_id = ? AND estado IN ('pendiente','preparacion','lista'))`,
  )
    .bind(id, id, id)
    .run();
  if (cierre.meta.changes !== 1) falla(409, "La mesa cambió mientras cobrabas. Revisa el pedido e intenta de nuevo.");

  const cuenta = await cuentaAtencion(c.env.DB, id);
  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(`UPDATE visitas SET estado = 'cancelada' WHERE atencion_id = ? AND estado = 'pendiente'`).bind(id),
  ];
  for (const l of cuenta.lineas) {
    if (l.visita?.estado !== "validada") continue;
    stmts.push(
      l.subtotal > 0
        ? c.env.DB.prepare(`UPDATE visitas SET consumo = ?, descuento = ? WHERE id = ?`).bind(l.subtotal, l.descuento, l.visita.id)
        : c.env.DB.prepare(`UPDATE visitas SET estado = 'cancelada' WHERE id = ?`).bind(l.visita.id), // sin consumo no cuenta
    );
  }
  await c.env.DB.batch(stmts);
  return c.json({ ok: true, cuenta: await cuentaAtencion(c.env.DB, id) });
});

/** Regla 4: un consumo cancelado no suma visitas */
app.post("/api/atenciones/:id/cancelar", requiere(...PERSONAL_SALA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  await atencionAbierta(c.env.DB, id);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE visitas SET estado = 'cancelada' WHERE atencion_id = ?`).bind(id),
    c.env.DB.prepare(`UPDATE comandas SET estado = 'cancelada', actualizada_en = datetime('now') WHERE atencion_id = ? AND estado <> 'entregada'`).bind(id),
    c.env.DB.prepare(`UPDATE atenciones SET estado = 'cancelada', cerrada_en = datetime('now') WHERE id = ?`).bind(id),
  ]);
  return c.json({ ok: true });
});

// ───────────────────────── Cocina (RF-04) ─────────────────────────

app.get("/api/cocina", requiere(...PERSONAL_COCINA), async (c) => {
  const [comandas, items] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT co.id, co.estado, co.enviada_en, co.actualizada_en, m.numero AS mesa, u.nombre AS mozo
       FROM comandas co JOIN atenciones a ON a.id = co.atencion_id JOIN mesas m ON m.id = a.mesa_id JOIN usuarios u ON u.id = a.mozo_id
       WHERE co.estado IN ('pendiente','preparacion','lista')
          OR (co.estado = 'entregada' AND co.actualizada_en > datetime('now', '-20 minutes'))
       ORDER BY co.enviada_en`,
    ),
    c.env.DB.prepare(
      `SELECT i.comanda_id, p.nombre AS plato, i.cantidad, i.observacion, ce.numero AS comensal, ce.nombre AS comensal_nombre
       FROM items i JOIN platos p ON p.id = i.plato_id JOIN comensales ce ON ce.id = i.comensal_id
       JOIN comandas co ON co.id = i.comanda_id
       WHERE co.estado IN ('pendiente','preparacion','lista','entregada') AND co.enviada_en > datetime('now', '-1 day')
       ORDER BY i.id`,
    ),
  ]);
  const porComanda = new Map<number, any[]>();
  for (const it of items.results as any[]) {
    if (!porComanda.has(it.comanda_id)) porComanda.set(it.comanda_id, []);
    porComanda.get(it.comanda_id)!.push(it);
  }
  return c.json({ comandas: (comandas.results as any[]).map((co) => ({ ...co, items: porComanda.get(co.id) ?? [] })) });
});

const SIGUIENTE: Record<string, string> = { preparacion: "pendiente", lista: "preparacion" };

app.patch("/api/comandas/:id", requiere(...PERSONAL_COCINA), async (c) => {
  const id = entero(c.req.param("id"), "id");
  const b = await c.req.json().catch(() => ({}));
  const estado = String(b.estado);
  const desde = SIGUIENTE[estado];
  if (!desde) falla(400, "Estado no válido. Usa 'preparacion' o 'lista'.");
  const r = await c.env.DB.prepare(
    `UPDATE comandas SET estado = ?, actualizada_en = datetime('now') WHERE id = ? AND estado = ?`,
  )
    .bind(estado, id, desde)
    .run();
  if (r.meta.changes !== 1) falla(409, "La comanda cambió de estado. Actualiza la pantalla.");
  return c.json({ ok: true });
});

// ───────────────────────── Administrador (RF-09) ─────────────────────────

const admin = requiere("admin");

app.get("/api/admin/resumen", admin, async (c) => {
  const hoy = hoyLima();
  const r = await c.env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM atenciones WHERE estado = 'abierta') AS mesas_abiertas,
       (SELECT COUNT(*) FROM visitas WHERE estado = 'validada' AND fecha = ?) AS visitas_hoy,
       (SELECT COUNT(*) FROM visitas WHERE estado = 'validada' AND canje = 1 AND fecha = ?) AS canjes_hoy,
       (SELECT COALESCE(SUM(descuento), 0) FROM visitas WHERE estado = 'validada' AND fecha = ?) AS descuento_hoy,
       (SELECT COUNT(*) FROM usuarios WHERE rol = 'cliente') AS clientes,
       (SELECT COUNT(*) FROM platos WHERE disponible = 0) AS agotados`,
  )
    .bind(hoy, hoy, hoy)
    .first();
  return c.json(r);
});

app.post("/api/admin/platos", admin, async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const r = await c.env.DB.prepare(
    `INSERT INTO platos (categoria_id, nombre, descripcion, precio, disponible, destacado, orden)
     VALUES (?, ?, ?, ?, 1, 0, (SELECT COALESCE(MAX(orden), 0) + 1 FROM platos WHERE categoria_id = ?)) RETURNING id`,
  )
    .bind(
      entero(b.categoria_id, "categoría"),
      texto(b.nombre, "nombre", { max: 60 }),
      texto(b.descripcion, "descripción", { max: 240, requerido: false }),
      precioValido(b.precio),
      entero(b.categoria_id, "categoría"),
    )
    .first<{ id: number }>();
  return c.json({ id: r!.id }, 201);
});

function precioValido(v: unknown): number {
  const p = entero(v, "precio");
  if (p < 0 || p > 100000) falla(400, "Precio no válido.");
  return p;
}

app.patch("/api/admin/platos/:id", admin, async (c) => {
  const id = entero(c.req.param("id"), "id");
  const b = await c.req.json().catch(() => ({}));
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (b.nombre !== undefined) (sets.push("nombre = ?"), vals.push(texto(b.nombre, "nombre", { max: 60 })));
  if (b.descripcion !== undefined) (sets.push("descripcion = ?"), vals.push(texto(b.descripcion, "descripción", { max: 240, requerido: false })));
  if (b.precio !== undefined) (sets.push("precio = ?"), vals.push(precioValido(b.precio)));
  if (b.disponible !== undefined) (sets.push("disponible = ?"), vals.push(b.disponible ? 1 : 0));
  if (b.categoria_id !== undefined) (sets.push("categoria_id = ?"), vals.push(entero(b.categoria_id, "categoría")));
  if (!sets.length) falla(400, "No hay cambios.");
  await c.env.DB.prepare(`UPDATE platos SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, id).run();
  return c.json({ ok: true });
});

app.delete("/api/admin/platos/:id", admin, async (c) => {
  const id = entero(c.req.param("id"), "id");
  const usado = await c.env.DB.prepare(`SELECT 1 FROM items WHERE plato_id = ? LIMIT 1`).bind(id).first();
  if (usado) falla(409, "Este plato ya tiene pedidos registrados. Márcalo como agotado en lugar de borrarlo.");
  await c.env.DB.prepare(`DELETE FROM platos WHERE id = ?`).bind(id).run();
  return c.json({ ok: true });
});

/** Subir foto del plato a R2 */
app.post("/api/admin/platos/:id/foto", admin, async (c) => {
  const id = entero(c.req.param("id"), "id");
  const form = await c.req.formData();
  const f = form.get("foto");
  if (!(f instanceof File)) falla(400, "Adjunta una imagen.");
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) falla(400, "La foto debe ser JPG, PNG o WebP.");
  if (f.size > 5 * 1024 * 1024) falla(400, "La foto pesa más de 5 MB.");
  const prev = await c.env.DB.prepare(`SELECT foto_key FROM platos WHERE id = ?`).bind(id).first<{ foto_key: string | null }>();
  if (!prev) falla(404, "El plato no existe.");
  const ext = f.type.split("/")[1].replace("jpeg", "jpg");
  const key = `platos/${id}-${Date.now()}.${ext}`;
  await c.env.FOTOS.put(key, f.stream(), { httpMetadata: { contentType: f.type } });
  const r = await c.env.DB.prepare(`UPDATE platos SET foto_key = ? WHERE id = ?`).bind(key, id).run();
  if (r.meta.changes !== 1) {
    await c.env.FOTOS.delete(key); // no dejar fotos huérfanas en R2
    falla(404, "El plato ya no existe.");
  }
  if (prev?.foto_key && prev.foto_key !== key && /^platos\/\d+-\d+\./.test(prev.foto_key)) await c.env.FOTOS.delete(prev.foto_key);
  return c.json({ foto: fotoUrl(key) });
});

app.get("/api/admin/personal", admin, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, nombre, usuario, rol, activo, creado_en FROM usuarios WHERE rol <> 'cliente' ORDER BY rol, nombre`,
  ).all();
  return c.json({ personal: results });
});

const ROLES_PERSONAL = ["mozo", "cocinero", "admin"];

app.post("/api/admin/personal", admin, async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const usuario = texto(b.usuario, "usuario", { max: 30 }).toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) falla(400, "El usuario solo puede tener letras, números, punto o guion (3 a 30).");
  const pin = texto(b.pin, "PIN", { max: 12 });
  if (!/^\d{4,8}$/.test(pin)) falla(400, "El PIN debe tener de 4 a 8 dígitos.");
  const rol = String(b.rol);
  if (!ROLES_PERSONAL.includes(rol)) falla(400, "Rol no válido.");
  try {
    const r = await c.env.DB.prepare(`INSERT INTO usuarios (nombre, usuario, pin_hash, rol) VALUES (?, ?, ?, ?) RETURNING id`)
      .bind(texto(b.nombre, "nombre", { max: 60 }), usuario, await hashPin(pin), rol)
      .first<{ id: number }>();
    return c.json({ id: r!.id }, 201);
  } catch {
    falla(409, "Ese usuario ya existe.");
  }
});

app.patch("/api/admin/personal/:id", admin, async (c) => {
  const id = entero(c.req.param("id"), "id");
  const b = await c.req.json().catch(() => ({}));
  const u = await c.env.DB.prepare(`SELECT usuario, rol FROM usuarios WHERE id = ? AND rol <> 'cliente'`).bind(id).first<{ usuario: string; rol: string }>();
  if (!u) falla(404, "No existe ese miembro del personal.");
  if (id === c.get("sesion").uid && (b.activo === false || (b.rol && b.rol !== "admin"))) {
    falla(400, "No puedes desactivarte ni quitarte el rol de administrador a ti mismo.");
  }
  if (b.rol !== undefined) {
    if (!ROLES_PERSONAL.includes(String(b.rol))) falla(400, "Rol no válido.");
    await c.env.DB.prepare(`UPDATE usuarios SET rol = ? WHERE id = ?`).bind(String(b.rol), id).run();
  }
  if (b.activo !== undefined) await c.env.DB.prepare(`UPDATE usuarios SET activo = ? WHERE id = ?`).bind(b.activo ? 1 : 0, id).run();
  if (b.pin !== undefined) {
    const pin = String(b.pin);
    if (!/^\d{4,8}$/.test(pin)) falla(400, "El PIN debe tener de 4 a 8 dígitos.");
    await c.env.DB.prepare(`UPDATE usuarios SET pin_hash = ? WHERE id = ?`).bind(await hashPin(pin), id).run();
  }
  return c.json({ ok: true });
});

/** RF-09: qué se validó, cuándo y por quién */
app.get("/api/admin/validaciones", admin, async (c) => {
  const desde = c.req.query("desde") || "2000-01-01";
  const hasta = c.req.query("hasta") || "2999-12-31";
  const { results } = await c.env.DB.prepare(
    `SELECT v.id, v.fecha, v.estado, v.consumo, v.descuento, v.canje, v.validada_en,
            cl.nombre AS cliente, cl.celular, pe.nombre AS validada_por, m.numero AS mesa
     FROM visitas v
     JOIN usuarios cl ON cl.id = v.cliente_id
     LEFT JOIN usuarios pe ON pe.id = v.validada_por
     JOIN atenciones a ON a.id = v.atencion_id JOIN mesas m ON m.id = a.mesa_id
     WHERE v.fecha BETWEEN ? AND ?
     ORDER BY COALESCE(v.validada_en, v.escaneada_en) DESC LIMIT 300`,
  )
    .bind(desde, hasta)
    .all();
  return c.json({ validaciones: results });
});

app.get("/api/admin/clientes", admin, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, nombre, celular, activo, creado_en FROM usuarios WHERE rol = 'cliente' ORDER BY nombre`,
  ).all<{ id: number; nombre: string; celular: string; activo: number; creado_en: string }>();
  const clientes = await Promise.all(
    results.map(async (cl) => {
      const p = await progresoCliente(c.env.DB, cl.id);
      return { ...cl, enCiclo: p.enCiclo, tieneDescuento: p.tieneDescuento, totalValidadas: p.totalValidadas, canjes: p.canjes };
    }),
  );
  return c.json({ clientes });
});

/** El cliente olvidó su PIN: en el local, administración le pone uno nuevo y él lo cambia después. */
app.post("/api/admin/clientes/:id/pin", admin, async (c) => {
  const id = entero(c.req.param("id"), "id");
  const b = await c.req.json().catch(() => ({}));
  const pin = pinClienteDe(b.pin);
  const r = await c.env.DB.prepare(`UPDATE usuarios SET pin_hash = ? WHERE id = ? AND rol = 'cliente' RETURNING celular`)
    .bind(await hashPin(pin), id)
    .first<{ celular: string }>();
  if (!r) falla(404, "No existe ese cliente.");
  await c.env.SESIONES.delete(`pinc:${r.celular}`); // desbloquea si estaba bloqueado
  return c.json({ ok: true });
});

app.all("/api/*", (c) => c.json({ error: "Ruta no encontrada." }, 404));

export default app;

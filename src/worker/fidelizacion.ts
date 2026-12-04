import { VISITAS_PARA_DESCUENTO, descuentoDe } from "./lib";

export interface VisitaFila {
  id: number;
  fecha: string;
  consumo: number;
  descuento: number;
  canje: number;
  validada_en: string;
  validada_por_nombre: string | null;
}

export interface Progreso {
  /** Visitas validadas en el ciclo actual (0..5) */
  enCiclo: number;
  meta: number;
  /** true si la próxima visita validada recibe el 20 % */
  tieneDescuento: boolean;
  totalValidadas: number;
  canjes: number;
  historial: VisitaFila[];
}

/**
 * Regla: tras 5 visitas validadas, la 6.ª tiene 20 % de descuento.
 * La visita del canje no suma al ciclo siguiente: el ciclo vuelve a 0.
 */
export async function progresoCliente(db: D1Database, clienteId: number): Promise<Progreso> {
  const { results } = await db
    .prepare(
      `SELECT v.id, v.fecha, v.consumo, v.descuento, v.canje, v.validada_en, u.nombre AS validada_por_nombre
       FROM visitas v LEFT JOIN usuarios u ON u.id = v.validada_por
       WHERE v.cliente_id = ? AND v.estado = 'validada'
       ORDER BY v.validada_en ASC, v.id ASC`,
    )
    .bind(clienteId)
    .all<VisitaFila>();

  let enCiclo = 0;
  let canjes = 0;
  for (const v of results) {
    if (v.canje) {
      enCiclo = 0;
      canjes++;
    } else {
      enCiclo++;
    }
  }
  return {
    enCiclo: Math.min(enCiclo, VISITAS_PARA_DESCUENTO),
    meta: VISITAS_PARA_DESCUENTO,
    tieneDescuento: enCiclo >= VISITAS_PARA_DESCUENTO,
    totalValidadas: results.length,
    canjes,
    historial: results.slice().reverse(),
  };
}

export async function consumoComensal(db: D1Database, comensalId: number): Promise<number> {
  const r = await db
    .prepare(`SELECT COALESCE(SUM(cantidad * precio), 0) AS total FROM items WHERE comensal_id = ?`)
    .bind(comensalId)
    .first<{ total: number }>();
  return r?.total ?? 0;
}

export interface LineaCuenta {
  comensal_id: number;
  numero: number;
  nombre: string | null;
  cliente_id: number | null;
  cliente_nombre: string | null;
  subtotal: number;
  descuento: number;
  total: number;
  visita: null | { id: number; estado: string; canje: number };
}

/** Cuenta por comensal: el descuento solo afecta el consumo individual del titular. */
export async function cuentaAtencion(db: D1Database, atencionId: number) {
  const { results: comensales } = await db
    .prepare(
      `SELECT c.id, c.numero, c.nombre, c.cliente_id, u.nombre AS cliente_nombre,
              COALESCE((SELECT SUM(i.cantidad * i.precio) FROM items i WHERE i.comensal_id = c.id), 0) AS subtotal,
              v.id AS visita_id, v.estado AS visita_estado, v.canje AS visita_canje
       FROM comensales c
       LEFT JOIN usuarios u ON u.id = c.cliente_id
       LEFT JOIN visitas v ON v.comensal_id = c.id AND v.atencion_id = c.atencion_id AND v.estado <> 'cancelada'
       WHERE c.atencion_id = ?
       ORDER BY c.numero`,
    )
    .bind(atencionId)
    .all<{
      id: number;
      numero: number;
      nombre: string | null;
      cliente_id: number | null;
      cliente_nombre: string | null;
      subtotal: number;
      visita_id: number | null;
      visita_estado: string | null;
      visita_canje: number | null;
    }>();

  const lineas: LineaCuenta[] = comensales.map((c) => {
    const conDescuento = c.visita_estado === "validada" && c.visita_canje === 1;
    const descuento = conDescuento ? descuentoDe(c.subtotal) : 0;
    return {
      comensal_id: c.id,
      numero: c.numero,
      nombre: c.nombre,
      cliente_id: c.cliente_id,
      cliente_nombre: c.cliente_nombre,
      subtotal: c.subtotal,
      descuento,
      total: c.subtotal - descuento,
      visita: c.visita_id ? { id: c.visita_id, estado: c.visita_estado!, canje: c.visita_canje ?? 0 } : null,
    };
  });

  const subtotal = lineas.reduce((s, l) => s + l.subtotal, 0);
  const descuento = lineas.reduce((s, l) => s + l.descuento, 0);
  return { lineas, subtotal, descuento, total: subtotal - descuento };
}

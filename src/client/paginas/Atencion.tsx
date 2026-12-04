import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { api, ErrorApi, fechaHora, hora, soles, type Plato } from "../api";
import { Boton, Cargando, Icono, Inti, Insignia, MensajeError, Modal, Tarjeta, avisar, useCadaTanto } from "../componentes";
import { EscanerQr } from "../EscanerQr";
import { BarraPersonal } from "../Personal";
import { BannerAvisos } from "./avisos";

interface Item {
  id: number;
  comensal_id: number;
  plato_id: number;
  plato: string;
  cantidad: number;
  precio: number;
  observacion: string;
  comanda_id: number | null;
  comanda_estado: string | null;
}
interface Linea {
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
interface Datos {
  atencion: { id: number; estado: string; abierta_en: string; mesa: number; zona: string; mozo: string };
  items: Item[];
  comandas: { id: number; estado: string; enviada_en: string; actualizada_en: string }[];
  cuenta: { lineas: Linea[]; subtotal: number; descuento: number; total: number };
}

const ESTADO_COMANDA: Record<string, { texto: string; tono: "aji" | "terracota" | "verde" | "gris" }> = {
  pendiente: { texto: "Pendiente", tono: "aji" },
  preparacion: { texto: "En preparación", tono: "terracota" },
  lista: { texto: "¡Lista!", tono: "verde" },
  entregada: { texto: "Entregada", tono: "gris" },
  cancelada: { texto: "Cancelada", tono: "gris" },
};

const nombreComensal = (l: Pick<Linea, "numero" | "nombre">) => `Comensal ${l.numero}${l.nombre ? ` · ${l.nombre}` : ""}`;

export default function Atencion() {
  const id = Number(useParams().id);
  const navegar = useNavigate();
  const [d, setD] = useState<Datos | null>(null);
  const [platos, setPlatos] = useState<Plato[]>([]);
  const [error, setError] = useState("");
  const [sel, setSel] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [modal, setModal] = useState<null | "qr" | "cobro" | "nombre">(null);

  const cargar = useCallback(() => {
    api<Datos>(`/api/atenciones/${id}`)
      .then((r) => {
        setD(r);
        setError("");
        setSel((s) => s ?? r.cuenta.lineas[0]?.comensal_id ?? null);
      })
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(cargar, [cargar]);
  useEffect(() => {
    api<{ platos: Plato[] }>("/api/carta").then((r) => setPlatos(r.platos)).catch(() => {});
  }, []);
  useCadaTanto(cargar, 5000);

  async function accion(fn: () => Promise<unknown>, ok?: string) {
    setOcupado(true);
    try {
      await fn();
      if (ok) avisar(ok);
      cargar();
    } catch (e: any) {
      avisar(e.message, "error");
    } finally {
      setOcupado(false);
    }
  }

  const linea = d?.cuenta.lineas.find((l) => l.comensal_id === sel);
  const itemsSel = d?.items.filter((i) => i.comensal_id === sel) ?? [];
  const sinEnviar = d?.items.filter((i) => !i.comanda_id) ?? [];
  const abierta = d?.atencion.estado === "abierta";
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return platos.filter((p) => !q || p.nombre.toLowerCase().includes(q));
  }, [platos, busqueda]);

  if (!d) {
    return (
      <div>
        <BarraPersonal titulo="Atención" volver="/mozo" />
        <main className="max-w-md mx-auto p-4">{error ? <MensajeError texto={error} onReintentar={cargar} /> : <Cargando />}</main>
      </div>
    );
  }

  return (
    <div className="pb-44">
      <BarraPersonal titulo={`Mesa ${d.atencion.mesa} · ${d.cuenta.lineas.length} ${d.cuenta.lineas.length === 1 ? "comensal" : "comensales"}`} subtitulo={`${d.atencion.zona} · abierta ${hora(d.atencion.abierta_en)}`} volver="/mozo">
        {abierta && (
          <button onClick={() => setModal("qr")} className="shrink-0 flex items-center gap-1.5 rounded-full border border-terracota/30 bg-white px-3 py-2 text-sm font-semibold text-terracota">
            <Icono nombre="qr_code_scanner" className="text-[20px]" /> QR
          </button>
        )}
      </BarraPersonal>
      <BannerAvisos ocultarAtencion={id} />

      <main className="max-w-md mx-auto px-4 pt-4 space-y-5">
        {!abierta && (
          <div className="rounded-xl bg-arena px-4 py-3 text-sm">
            Esta atención está <strong>{d.atencion.estado}</strong>. Solo lectura.
          </div>
        )}

        {/* Estado de las comandas en cocina */}
        {d.comandas.length > 0 && (
          <section className="space-y-2" aria-label="Comandas">
            {d.comandas.map((c, i) => (
              <div key={c.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${c.estado === "lista" ? "bg-hierba/15 border border-hierba/40" : "bg-white border border-cafe/10"}`}>
                <Icono nombre={c.estado === "lista" ? "notifications_active" : "skillet"} className={c.estado === "lista" ? "text-hierba latido" : "text-terracota"} lleno={c.estado === "lista"} />
                <div className="flex-1 text-sm">
                  <div className="font-semibold">Comanda {i + 1}</div>
                  <div className="text-xs text-cafe/60">Enviada {hora(c.enviada_en)}</div>
                </div>
                <Insignia tono={ESTADO_COMANDA[c.estado].tono}>{ESTADO_COMANDA[c.estado].texto}</Insignia>
                {c.estado === "lista" && abierta && (
                  <Boton variante="exito" className="px-3 py-1.5 text-sm" disabled={ocupado} onClick={() => accion(() => api(`/api/comandas/${c.id}/entregada`, { metodo: "POST" }), "Comanda entregada")}>
                    Entregada
                  </Boton>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Comensales */}
        <div className="-mx-4 px-4 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none]" role="tablist" aria-label="Comensales">
          {d.cuenta.lineas.map((l) => (
            <button
              key={l.comensal_id}
              role="tab"
              aria-selected={l.comensal_id === sel}
              onClick={() => setSel(l.comensal_id)}
              className={`shrink-0 flex items-center gap-2 rounded-full px-4 py-2 border-2 text-sm font-semibold transition ${
                l.comensal_id === sel ? "border-terracota bg-white" : "border-transparent bg-white/70 text-cafe/70"
              }`}
            >
              {nombreComensal(l)}
              {l.cliente_id && <Icono nombre={l.visita?.estado === "validada" ? "verified" : "qr_code_2"} className={`text-[16px] ${l.visita?.estado === "validada" ? "text-hierba" : "text-aji"}`} lleno />}
            </button>
          ))}
          {abierta && (
            <button
              className="shrink-0 rounded-full px-4 py-2 border-2 border-dashed border-cafe/25 text-sm text-cafe/70"
              disabled={ocupado}
              onClick={() =>
                accion(async () => {
                  const r = await api<{ id: number }>(`/api/atenciones/${id}/comensales`, { metodo: "POST" });
                  setSel(r.id);
                }, "Comensal agregado")
              }
            >
              + Comensal
            </button>
          )}
        </div>

        {linea && (
          <section className="space-y-3" aria-label={`Pedido de ${nombreComensal(linea)}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-2xl font-bold leading-tight">Pedido de {nombreComensal(linea)}</h2>
              {abierta && (
                <button className="text-xs text-terracota underline shrink-0" onClick={() => setModal("nombre")}>
                  Nombre
                </button>
              )}
            </div>
            {linea.cliente_nombre && (
              <div className="flex items-center gap-2 text-sm">
                <Insignia tono={linea.visita?.estado === "validada" ? "verde" : "aji"}>
                  <Icono nombre="person_check" className="text-[14px]" /> {linea.cliente_nombre} ·{" "}
                  {linea.visita?.estado === "validada" ? (linea.visita.canje ? "visita validada con 20 %" : "visita validada") : "falta confirmar validación"}
                </Insignia>
              </div>
            )}
            {itemsSel.length === 0 && <p className="text-sm text-cafe/60">Todavía no tiene platos. Agrégalos desde la carta.</p>}
            {itemsSel.map((it) => (
              <FilaItem key={it.id} item={it} editable={abierta && !it.comanda_id} ocupado={ocupado} accion={accion} />
            ))}
          </section>
        )}

        {abierta && (
          <section className="space-y-3" aria-label="Agregar de la carta">
            <h2 className="text-xl font-bold">Agregar de la carta</h2>
            <label className="flex items-center gap-2 rounded-full border border-cafe/25 bg-white px-4 py-2.5 focus-within:border-terracota">
              <Icono nombre="search" className="text-cafe/50" />
              <input className="flex-1 outline-none bg-transparent" placeholder="Buscar plato de la carta…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
            <Tarjeta className="divide-y divide-cafe/10 overflow-hidden">
              {filtrados.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className={p.disponible ? "" : "text-neutral-400 line-through"}>{p.nombre}</div>
                    <div className="text-sm text-cafe/70">{p.disponible ? soles(p.precio) : "Agotado"}</div>
                  </div>
                  <Boton
                    variante="secundario"
                    className="rounded-full px-4 py-1.5 text-sm"
                    disabled={!p.disponible || ocupado || !sel}
                    onClick={() => accion(() => api(`/api/atenciones/${id}/items`, { cuerpo: { comensal_id: sel, plato_id: p.id, cantidad: 1 } }), `${p.nombre} agregado`)}
                  >
                    + Agregar
                  </Boton>
                </div>
              ))}
            </Tarjeta>
          </section>
        )}

        <Tarjeta className="p-4 space-y-2">
          {linea && (
            <div className="flex justify-between text-cafe/70">
              <span>Subtotal {nombreComensal(linea)}</span>
              <span className="font-semibold text-cafe">{soles(linea.subtotal)}</span>
            </div>
          )}
          {d.cuenta.descuento > 0 && (
            <div className="flex justify-between text-hierba text-sm">
              <span>Descuentos de fidelización</span>
              <span>− {soles(d.cuenta.descuento)}</span>
            </div>
          )}
          <div className="border-t border-dashed border-cafe/20 pt-2 flex justify-between items-baseline">
            <span className="font-bold text-lg">Total de la mesa</span>
            <span className="font-bold text-2xl text-terracota">{soles(d.cuenta.total)}</span>
          </div>
        </Tarjeta>
      </main>

      {abierta && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-gradient-to-t from-crema via-crema to-crema/0 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="max-w-md mx-auto px-4 space-y-2">
            <Boton className="w-full py-4 text-lg rounded-2xl" disabled={!sinEnviar.length} cargando={ocupado} onClick={() => accion(() => api(`/api/atenciones/${id}/comanda`, { metodo: "POST" }), "Comanda enviada a cocina")}>
              <Inti className="w-5 h-5 text-aji" />
              <Icono nombre="restaurant" /> Enviar comanda a cocina {sinEnviar.length ? `(${sinEnviar.reduce((s, i) => s + i.cantidad, 0)})` : ""}
            </Boton>
            <Boton variante="secundario" className="w-full py-3 rounded-2xl" onClick={() => setModal("cobro")}>
              <Icono nombre="payments" /> Cobrar mesa
            </Boton>
          </div>
        </div>
      )}

      <Modal abierto={modal === "qr"} onCerrar={() => setModal(null)} titulo="Escanear QR del cliente">
        {modal === "qr" && <ValidarQr atencionId={id} lineas={d.cuenta.lineas} inicial={sel} onListo={() => { setModal(null); cargar(); }} />}
      </Modal>
      <Modal abierto={modal === "cobro"} onCerrar={() => setModal(null)} titulo={`Cobro · Mesa ${d.atencion.mesa}`}>
        <Cobro d={d} onCobrado={() => navegar("/mozo")} />
      </Modal>
      <Modal abierto={modal === "nombre"} onCerrar={() => setModal(null)} titulo="Nombre del comensal">
        {linea && <EditarNombre linea={linea} onGuardado={() => { setModal(null); cargar(); }} />}
      </Modal>
    </div>
  );
}

function FilaItem({ item: it, editable, ocupado, accion }: { item: Item; editable: boolean; ocupado: boolean; accion: (fn: () => Promise<unknown>, ok?: string) => Promise<void> }) {
  const [obs, setObs] = useState(it.observacion);
  useEffect(() => setObs(it.observacion), [it.observacion]);
  return (
    <Tarjeta className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-lg leading-tight">{it.plato}</div>
          <div className="text-terracota font-semibold">{soles(it.precio * it.cantidad)}</div>
        </div>
        {editable ? (
          <div className="flex items-center rounded-xl border border-cafe/15 bg-crema p-1">
            <button
              className="w-9 h-9 rounded-lg bg-white grid place-items-center disabled:opacity-40"
              aria-label={it.cantidad === 1 ? "Quitar plato" : "Restar uno"}
              disabled={ocupado}
              onClick={() =>
                accion(() => (it.cantidad === 1 ? api(`/api/items/${it.id}`, { metodo: "DELETE" }) : api(`/api/items/${it.id}`, { metodo: "PATCH", cuerpo: { cantidad: it.cantidad - 1 } })))
              }
            >
              <Icono nombre={it.cantidad === 1 ? "delete" : "remove"} className="text-[20px]" />
            </button>
            <span className="w-8 text-center font-semibold">{it.cantidad}</span>
            <button className="w-9 h-9 rounded-lg bg-terracota text-white grid place-items-center" aria-label="Sumar uno" disabled={ocupado} onClick={() => accion(() => api(`/api/items/${it.id}`, { metodo: "PATCH", cuerpo: { cantidad: it.cantidad + 1 } }))}>
              <Icono nombre="add" className="text-[20px]" />
            </button>
          </div>
        ) : (
          <div className="text-right text-sm">
            <div className="font-semibold">× {it.cantidad}</div>
            {it.comanda_estado && <Insignia tono={ESTADO_COMANDA[it.comanda_estado].tono}>{ESTADO_COMANDA[it.comanda_estado].texto}</Insignia>}
          </div>
        )}
      </div>
      {editable ? (
        <label className="flex items-center gap-2 rounded-full border border-cafe/25 px-3 py-2 focus-within:border-terracota">
          <Icono nombre="edit_note" className="text-cafe/50" />
          <input
            className="flex-1 outline-none bg-transparent text-sm"
            placeholder="Agregar observación… (ej. sin cebolla)"
            maxLength={140}
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            onBlur={() => obs !== it.observacion && accion(() => api(`/api/items/${it.id}`, { metodo: "PATCH", cuerpo: { observacion: obs } }), "Observación guardada")}
          />
        </label>
      ) : (
        it.observacion && <p className="text-sm text-cafe/70 flex items-center gap-1"><Icono nombre="edit_note" className="text-[18px]" /> {it.observacion}</p>
      )}
    </Tarjeta>
  );
}

interface Vista {
  visita_id: number;
  cliente: { id: number; nombre: string };
  progreso: { enCiclo: number; meta: number; tieneDescuento: boolean; totalValidadas: number };
  consumo: number;
  descuento: number;
}

/** RF-06/07/08: escanea el QR, muestra visitas previas y el descuento, y confirma la validación */
function ValidarQr({ atencionId, lineas, inicial, onListo }: { atencionId: number; lineas: Linea[]; inicial: number | null; onListo: () => void }) {
  const [comensal, setComensal] = useState<number>(inicial ?? lineas[0]?.comensal_id);
  const [vista, setVista] = useState<Vista | null>(null);
  const [yaValidado, setYaValidado] = useState<null | { cliente?: string; por?: string; validada_en?: string }>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function leido(qr: string) {
    setError("");
    setYaValidado(null);
    setOcupado(true);
    try {
      setVista(await api<Vista>(`/api/atenciones/${atencionId}/escanear`, { cuerpo: { comensal_id: comensal, qr } }));
    } catch (e) {
      const err = e as ErrorApi;
      if (err.datos?.yaValidado) setYaValidado(err.datos);
      else setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function confirmar() {
    if (!vista) return;
    setOcupado(true);
    try {
      const r = await api<{ canje: boolean; descuento: number; visitasEnCiclo: number; meta: number }>(`/api/visitas/${vista.visita_id}/validar`, { metodo: "POST" });
      avisar(r.canje ? `Visita validada · descuento de ${soles(r.descuento)}` : `Visita validada · ${r.visitasEnCiclo} de ${r.meta}`);
      onListo();
    } catch (e) {
      const err = e as ErrorApi;
      if (err.datos?.yaValidado) {
        setVista(null);
        setYaValidado({ cliente: vista.cliente.nombre });
      } else setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  if (yaValidado) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-aji/20 grid place-items-center text-cafe">
          <Icono nombre="verified" className="text-[36px]" />
        </div>
        <h3 className="font-titulo text-2xl font-bold">Ya validado</h3>
        <p className="text-sm text-cafe/75">
          {yaValidado.cliente ?? "Este cliente"} ya tiene su visita de hoy validada
          {yaValidado.por ? ` por ${yaValidado.por}` : ""}
          {yaValidado.validada_en ? ` (${fechaHora(yaValidado.validada_en)})` : ""}. Solo se cuenta una visita por día.
        </p>
        <Boton variante="secundario" className="w-full" onClick={() => setYaValidado(null)}>
          Escanear otro código
        </Boton>
      </div>
    );
  }

  if (vista) {
    const p = vista.progreso;
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-hierba/15 text-hierba grid place-items-center shrink-0">
            <Icono nombre="check_circle" />
          </div>
          <div>
            <div className="font-semibold text-lg">{vista.cliente.nombre} · QR válido</div>
            <div className="text-sm text-cafe/70">
              Visitas previas: {p.enCiclo} de {p.meta}
              {p.tieneDescuento ? <span className="text-hierba font-semibold"> · ¡Corresponde la 6.ª visita!</span> : <span> · con esta suma {p.enCiclo + 1}</span>}
            </div>
          </div>
        </div>
        {p.tieneDescuento ? (
          <div className="rounded-2xl border-2 border-aji/50 bg-aji/10 p-4 space-y-2">
            <div className="flex items-center gap-3">
              <Inti className="w-10 h-10 text-aji" />
              <div>
                <div className="font-titulo text-xl font-bold text-terracota">20 % de descuento</div>
                <div className="text-xs font-semibold tracking-widest text-cafe/70">CLIENTE FRECUENTE</div>
              </div>
            </div>
            <div className="text-sm flex justify-between"><span>Consumo individual actual</span><span>{soles(vista.consumo)}</span></div>
            <div className="text-sm flex justify-between text-hierba font-semibold"><span>Descuento 20 %</span><span>− {soles(vista.descuento)}</span></div>
            <p className="text-xs text-cafe/60">Se aplica solo al consumo de este comensal y se recalcula si agregas platos. Al confirmar, el ciclo vuelve a 0.</p>
          </div>
        ) : (
          <div className="rounded-xl bg-crema border border-cafe/10 p-3 text-sm text-cafe/80">
            Consumo individual actual: <strong>{soles(vista.consumo)}</strong>. Le faltan {p.meta - p.enCiclo - 1} visita(s) después de esta para su descuento.
          </div>
        )}
        {error && <MensajeError texto={error} />}
        <Boton variante="exito" className="w-full py-3.5 text-lg" cargando={ocupado} onClick={confirmar}>
          <Icono nombre="check_circle" /> Confirmar validación
        </Boton>
        <Boton variante="fantasma" className="w-full" onClick={() => setVista(null)}>
          Volver a escanear
        </Boton>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium">Vincular al comensal</span>
        <select className="mt-1 w-full rounded-xl border border-cafe/20 bg-white px-3 py-2.5" value={comensal} onChange={(e) => setComensal(Number(e.target.value))}>
          {lineas.map((l) => (
            <option key={l.comensal_id} value={l.comensal_id}>
              {nombreComensal(l)} {l.cliente_nombre ? `(${l.cliente_nombre})` : ""}
            </option>
          ))}
        </select>
      </label>
      <EscanerQr onLeido={leido} ocupado={ocupado} />
      {error && <MensajeError texto={error} />}
    </div>
  );
}

function Cobro({ d, onCobrado }: { d: Datos; onCobrado: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const pendientes = d.cuenta.lineas.filter((l) => l.visita?.estado === "pendiente");

  async function hacer(ruta: string, ok: string) {
    setOcupado(true);
    setError("");
    try {
      await api(ruta, { metodo: "POST" });
      avisar(ok);
      onCobrado();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="space-y-4">
      <Tarjeta className="overflow-hidden">
        <div className="tocapus" />
        <div className="p-4 space-y-3">
          {d.cuenta.lineas.map((l) => (
            <div key={l.comensal_id} className="text-sm">
              <div className="flex justify-between">
                <span className="font-medium">{nombreComensal(l)}</span>
                <span className={l.descuento ? "line-through text-cafe/50" : "font-semibold"}>{soles(l.subtotal)}</span>
              </div>
              {l.descuento > 0 && (
                <div className="flex justify-between text-hierba">
                  <span>Descuento 20 % ({l.cliente_nombre})</span>
                  <span className="font-semibold">{soles(l.total)}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </Tarjeta>
      <div className="puerta-inca rounded-b-2xl border-x-4 border-b-4 border-t-4 border-terracota/80 bg-white py-4 text-center">
        <div className="text-xs font-bold tracking-[0.25em] text-cafe/70">TOTAL A COBRAR</div>
        <div className="font-titulo text-4xl font-bold text-terracota">{soles(d.cuenta.total)}</div>
        {d.cuenta.descuento > 0 && <div className="text-xs text-hierba mt-1">Incluye {soles(d.cuenta.descuento)} de descuento</div>}
      </div>
      {pendientes.length > 0 && (
        <div className="rounded-xl bg-aji/15 border border-aji/40 px-3 py-2 text-sm">
          {pendientes.map((l) => l.cliente_nombre).join(", ")}: QR escaneado pero sin confirmar. Si cobras ahora, esa visita no se contará.
        </div>
      )}
      <p className="text-xs text-cafe/60 text-center">Pago en el local (efectivo, tarjeta o Yape en caja).</p>
      {error && <MensajeError texto={error} />}
      <Boton variante="exito" className="w-full py-3.5 text-lg" cargando={ocupado} onClick={() => hacer(`/api/atenciones/${d.atencion.id}/cobrar`, "Mesa cobrada y liberada")}>
        <Icono nombre="check_circle" /> Confirmar cobro y liberar mesa
      </Boton>
      {!confirmarCancelar ? (
        <Boton variante="fantasma" className="w-full text-sm" onClick={() => setConfirmarCancelar(true)}>
          Anular atención…
        </Boton>
      ) : (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 space-y-2 text-sm">
          <p>Se anulará la atención sin cobrar. Las visitas de esta mesa no contarán. ¿Seguro?</p>
          <div className="flex gap-2">
            <Boton variante="peligro" className="flex-1" cargando={ocupado} onClick={() => hacer(`/api/atenciones/${d.atencion.id}/cancelar`, "Atención anulada")}>
              Sí, anular
            </Boton>
            <Boton variante="fantasma" className="flex-1" onClick={() => setConfirmarCancelar(false)}>
              No
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}

function EditarNombre({ linea, onGuardado }: { linea: Linea; onGuardado: () => void }) {
  const [nombre, setNombre] = useState(linea.nombre ?? "");
  const [ocupado, setOcupado] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setOcupado(true);
        try {
          await api(`/api/comensales/${linea.comensal_id}`, { metodo: "PATCH", cuerpo: { nombre } });
          onGuardado();
        } catch (err: any) {
          avisar(err.message, "error");
        } finally {
          setOcupado(false);
        }
      }}
    >
      <input autoFocus maxLength={40} className="w-full rounded-xl border border-cafe/20 bg-white px-4 py-3" placeholder={`Comensal ${linea.numero}`} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      <Boton type="submit" className="w-full" cargando={ocupado}>
        Guardar
      </Boton>
    </form>
  );
}

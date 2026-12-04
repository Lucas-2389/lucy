import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, fechaCorta, fechaHora, soles, type Categoria, type Plato } from "../api";
import { Boton, Cargando, Icono, Insignia, MensajeError, Modal, Tarjeta, avisar } from "../componentes";
import { BarraPersonal } from "../Personal";

type Pestana = "resumen" | "carta" | "personal" | "validaciones" | "clientes";
const PESTANAS: { id: Pestana; texto: string; icono: string }[] = [
  { id: "resumen", texto: "Resumen", icono: "dashboard" },
  { id: "carta", texto: "Carta", icono: "restaurant_menu" },
  { id: "validaciones", texto: "Validaciones", icono: "verified" },
  { id: "clientes", texto: "Clientes", icono: "loyalty" },
  { id: "personal", texto: "Personal", icono: "badge" },
];

/** RF-09: panel del administrador */
export default function Admin() {
  const [p, setP] = useState<Pestana>("resumen");
  return (
    <div className="min-h-dvh pb-10">
      <BarraPersonal titulo="Panel de administración" subtitulo="Mama Lucy · Comida criolla" ancho="max-w-6xl" />
      <div className="max-w-6xl mx-auto px-4 pt-4 md:flex gap-6">
        <nav className="md:w-52 shrink-0 flex md:flex-col gap-1 overflow-x-auto [scrollbar-width:none] pb-3 md:pb-0" aria-label="Secciones">
          {PESTANAS.map((t) => (
            <button
              key={t.id}
              onClick={() => setP(t.id)}
              aria-current={p === t.id ? "page" : undefined}
              className={`shrink-0 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-left transition ${p === t.id ? "bg-terracota text-white shadow" : "hover:bg-arena"}`}
            >
              <Icono nombre={t.icono} className="text-[20px]" /> {t.texto}
            </button>
          ))}
          <div className="hidden md:block border-t border-cafe/10 my-2" />
          <Link to="/mozo" className="shrink-0 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-arena"><Icono nombre="table_restaurant" className="text-[20px]" /> Ir a sala</Link>
          <Link to="/cocina" className="shrink-0 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-arena"><Icono nombre="skillet" className="text-[20px]" /> Ir a cocina</Link>
        </nav>
        <main className="flex-1 min-w-0">
          {p === "resumen" && <Resumen />}
          {p === "carta" && <GestionCarta />}
          {p === "validaciones" && <Validaciones />}
          {p === "clientes" && <Clientes />}
          {p === "personal" && <Personal />}
        </main>
      </div>
    </div>
  );
}

function useDatos<T>(ruta: string) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(() => {
    api<T>(ruta).then((r) => { setDatos(r); setError(""); }).catch((e) => setError(e.message));
  }, [ruta]);
  useEffect(cargar, [cargar]);
  return { datos, error, cargar };
}

function Resumen() {
  const { datos: r, error, cargar } = useDatos<any>("/api/admin/resumen");
  if (error) return <MensajeError texto={error} onReintentar={cargar} />;
  if (!r) return <Cargando />;
  const tarjetas = [
    { t: "Mesas atendiéndose", v: r.mesas_abiertas, i: "table_restaurant" },
    { t: "Visitas validadas hoy", v: r.visitas_hoy, i: "verified" },
    { t: "Descuentos usados hoy", v: `${r.canjes_hoy} · ${soles(r.descuento_hoy)}`, i: "redeem" },
    { t: "Clientes registrados", v: r.clientes, i: "group" },
    { t: "Platos agotados", v: r.agotados, i: "block" },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tarjetas.map((x) => (
        <Tarjeta key={x.t} className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-terracota/10 text-terracota grid place-items-center"><Icono nombre={x.i} /></div>
          <div>
            <div className="text-sm text-cafe/70">{x.t}</div>
            <div className="font-titulo text-2xl font-bold">{x.v}</div>
          </div>
        </Tarjeta>
      ))}
    </div>
  );
}

function GestionCarta() {
  const { datos, error, cargar } = useDatos<{ categorias: Categoria[]; platos: Plato[] }>("/api/carta");
  const [editando, setEditando] = useState<Plato | "nuevo" | null>(null);

  async function cambiar(p: Plato, cambios: Record<string, unknown>, ok: string) {
    try {
      await api(`/api/admin/platos/${p.id}`, { metodo: "PATCH", cuerpo: cambios });
      avisar(ok);
      cargar();
    } catch (e: any) {
      avisar(e.message, "error");
    }
  }

  if (error) return <MensajeError texto={error} onReintentar={cargar} />;
  if (!datos) return <Cargando />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Carta</h2>
        <Boton onClick={() => setEditando("nuevo")}><Icono nombre="add" /> Nuevo plato</Boton>
      </div>
      {datos.categorias.map((c) => (
        <Tarjeta key={c.id} className="overflow-hidden">
          <div className="px-4 py-2.5 bg-arena font-titulo font-bold">{c.nombre}</div>
          <div className="divide-y divide-cafe/10">
            {datos.platos.filter((p) => p.categoria_id === c.id).map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                {p.foto ? <img src={p.foto} alt="" className="w-14 h-14 rounded-lg object-cover bg-arena" /> : <div className="w-14 h-14 rounded-lg bg-arena grid place-items-center text-cafe/30"><Icono nombre="image" /></div>}
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">{p.nombre} {p.destacado ? <Insignia tono="aji">Destacado</Insignia> : null}</div>
                  <div className="text-sm text-cafe/60 truncate">{p.descripcion}</div>
                </div>
                <div className="font-semibold w-20 text-right">{soles(p.precio)}</div>
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none" title="Disponibilidad">
                  <input type="checkbox" className="peer sr-only" checked={!!p.disponible} onChange={(e) => cambiar(p, { disponible: e.target.checked }, e.target.checked ? `${p.nombre}: disponible` : `${p.nombre}: agotado`)} />
                  <span className="w-11 h-6 rounded-full bg-neutral-300 peer-checked:bg-hierba relative transition after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
                  <span className="hidden sm:inline w-20">{p.disponible ? "Disponible" : "Agotado"}</span>
                </label>
                <button className="p-2 rounded-lg hover:bg-arena" aria-label={`Editar ${p.nombre}`} onClick={() => setEditando(p)}><Icono nombre="edit" /></button>
              </div>
            ))}
          </div>
        </Tarjeta>
      ))}
      <Modal abierto={!!editando} onCerrar={() => setEditando(null)} titulo={editando === "nuevo" ? "Nuevo plato" : "Editar plato"}>
        {editando && <FormPlato plato={editando === "nuevo" ? null : editando} categorias={datos.categorias} onListo={() => { setEditando(null); cargar(); }} />}
      </Modal>
    </div>
  );
}

function FormPlato({ plato, categorias, onListo }: { plato: Plato | null; categorias: Categoria[]; onListo: () => void }) {
  const [nombre, setNombre] = useState(plato?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(plato?.descripcion ?? "");
  const [precio, setPrecio] = useState(plato ? (plato.precio / 100).toFixed(2) : "");
  const [categoria, setCategoria] = useState(plato?.categoria_id ?? categorias[1]?.id ?? categorias[0]?.id);
  const [foto, setFoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  // Si el plato nuevo se creó pero la foto falló, el reintento reutiliza este id (no duplica el plato)
  const [idCreado, setIdCreado] = useState<number | null>(null);
  const archivo = useRef<HTMLInputElement>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const centimos = Math.round(Number(precio.replace(",", ".")) * 100);
    if (!Number.isFinite(centimos) || centimos < 0) return setError("Escribe un precio válido, por ejemplo 18.00");
    if (foto && !/^image\/(jpeg|png|webp)$/.test(foto.type)) return setError("La foto debe ser JPG, PNG o WebP.");
    if (foto && foto.size > 5 * 1024 * 1024) return setError("La foto pesa más de 5 MB. Elige una más liviana.");
    setOcupado(true);
    try {
      const cuerpo = { nombre, descripcion, precio: centimos, categoria_id: categoria };
      let id = plato?.id ?? idCreado;
      if (id) await api(`/api/admin/platos/${id}`, { metodo: "PATCH", cuerpo });
      else {
        id = (await api<{ id: number }>("/api/admin/platos", { cuerpo })).id;
        setIdCreado(id);
      }
      if (foto) {
        const f = new FormData();
        f.append("foto", foto);
        try {
          await api(`/api/admin/platos/${id}/foto`, { form: f });
        } catch (err: any) {
          throw new Error(`El plato se guardó, pero la foto no se pudo subir: ${err.message}`);
        }
      }
      avisar("Plato guardado");
      onListo();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function borrar() {
    if (!plato || !confirm(`¿Borrar "${plato.nombre}" de la carta? Esta acción no se puede deshacer.`)) return;
    setOcupado(true);
    try {
      await api(`/api/admin/platos/${plato.id}`, { metodo: "DELETE" });
      avisar("Plato borrado");
      onListo();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  const campo = "mt-1 w-full rounded-xl border border-cafe/20 bg-white px-3 py-2.5 outline-none focus:border-terracota";
  return (
    <form onSubmit={guardar} className="space-y-3">
      <label className="block text-sm font-medium">Nombre<input required maxLength={60} className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} /></label>
      <label className="block text-sm font-medium">Descripción<textarea maxLength={240} rows={3} className={campo} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium">Precio (S/)<input required inputMode="decimal" className={campo} value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="18.00" /></label>
        <label className="block text-sm font-medium">Categoría
          <select className={campo} value={categoria} onChange={(e) => setCategoria(Number(e.target.value))}>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        {foto ? <img src={URL.createObjectURL(foto)} alt="" className="w-16 h-16 rounded-lg object-cover" /> : plato?.foto ? <img src={plato.foto} alt="" className="w-16 h-16 rounded-lg object-cover" /> : null}
        <Boton type="button" variante="secundario" onClick={() => archivo.current?.click()}><Icono nombre="photo_camera" /> {plato?.foto || foto ? "Cambiar foto" : "Subir foto"}</Boton>
        <input ref={archivo} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
      </div>
      <p className="text-xs text-cafe/60">La foto se guarda en R2 (JPG, PNG o WebP, máx. 5 MB).</p>
      {error && <MensajeError texto={error} />}
      <Boton type="submit" className="w-full" cargando={ocupado}>Guardar</Boton>
      {plato && <Boton type="button" variante="peligro" className="w-full" disabled={ocupado} onClick={borrar}>Borrar plato</Boton>}
    </form>
  );
}

function Validaciones() {
  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const hace30 = new Date(Date.now() - 5 * 3600e3 - 30 * 864e5).toISOString().slice(0, 10);
  const [desde, setDesde] = useState(hace30);
  const [hasta, setHasta] = useState(hoy);
  const { datos, error, cargar } = useDatos<{ validaciones: any[] }>(`/api/admin/validaciones?desde=${desde}&hasta=${hasta}`);
  const v = datos?.validaciones ?? [];
  const validadas = v.filter((x) => x.estado === "validada");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 justify-between">
        <h2 className="text-2xl font-bold">Historial de validaciones</h2>
        <div className="flex gap-2 text-sm">
          <label>Desde<input type="date" className="ml-1 rounded-lg border border-cafe/20 px-2 py-1.5 bg-white" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label>Hasta<input type="date" className="ml-1 rounded-lg border border-cafe/20 px-2 py-1.5 bg-white" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        </div>
      </div>
      {datos && (
        <p className="text-sm text-cafe/70">
          {validadas.length} visitas validadas · {validadas.filter((x) => x.canje).length} con descuento · {soles(validadas.reduce((s, x) => s + x.descuento, 0))} descontados
        </p>
      )}
      {error && <MensajeError texto={error} onReintentar={cargar} />}
      {!datos && !error && <Cargando />}
      {datos && (
        <Tarjeta className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-arena text-left">
              <tr>
                <th className="px-3 py-2.5">Fecha</th><th className="px-3 py-2.5">Cliente</th><th className="px-3 py-2.5">Mesa</th>
                <th className="px-3 py-2.5">Validó</th><th className="px-3 py-2.5">Cuándo</th><th className="px-3 py-2.5 text-right">Consumo</th>
                <th className="px-3 py-2.5 text-right">Descuento</th><th className="px-3 py-2.5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cafe/10">
              {v.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-cafe/50">No hay validaciones en este rango.</td></tr>}
              {v.map((x) => (
                <tr key={x.id}>
                  <td className="px-3 py-2 whitespace-nowrap">{fechaCorta(x.fecha)}</td>
                  <td className="px-3 py-2"><div className="font-medium">{x.cliente}</div><div className="text-xs text-cafe/50">{x.celular}</div></td>
                  <td className="px-3 py-2">{x.mesa}</td>
                  <td className="px-3 py-2">{x.validada_por ?? "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fechaHora(x.validada_en)}</td>
                  <td className="px-3 py-2 text-right">{soles(x.consumo)}</td>
                  <td className="px-3 py-2 text-right">{x.descuento ? <span className="text-hierba font-semibold">− {soles(x.descuento)}</span> : "—"}</td>
                  <td className="px-3 py-2">
                    <Insignia tono={x.estado === "validada" ? (x.canje ? "aji" : "verde") : x.estado === "pendiente" ? "terracota" : "gris"}>
                      {x.estado === "validada" ? (x.canje ? "Canje 20 %" : "Validada") : x.estado === "pendiente" ? "Pendiente" : "Cancelada"}
                    </Insignia>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tarjeta>
      )}
    </div>
  );
}

function Clientes() {
  const { datos, error, cargar } = useDatos<{ clientes: any[] }>("/api/admin/clientes");
  const [pinDe, setPinDe] = useState<any>(null);
  if (error) return <MensajeError texto={error} onReintentar={cargar} />;
  if (!datos) return <Cargando />;
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Clientes del Club del Sol Inca</h2>
      <Tarjeta className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-arena text-left">
            <tr><th className="px-3 py-2.5">Cliente</th><th className="px-3 py-2.5">Ciclo actual</th><th className="px-3 py-2.5">Visitas totales</th><th className="px-3 py-2.5">Descuentos usados</th><th className="px-3 py-2.5">Registro</th><th className="px-3 py-2.5"><span className="sr-only">Acciones</span></th></tr>
          </thead>
          <tbody className="divide-y divide-cafe/10">
            {datos.clientes.map((c) => (
              <tr key={c.id}>
                <td className="px-3 py-2"><div className="font-medium">{c.nombre}</div><div className="text-xs text-cafe/50">{c.celular ?? "—"}</div></td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <span key={i} className={`w-3 h-3 rounded-sm ${i < c.enCiclo ? "bg-terracota" : "bg-arena"}`} />)}</div>
                    {c.tieneDescuento ? <Insignia tono="aji">Próxima: 20 %</Insignia> : <span className="text-cafe/60">{c.enCiclo}/5</span>}
                  </div>
                </td>
                <td className="px-3 py-2">{c.totalValidadas}</td>
                <td className="px-3 py-2">{c.canjes}</td>
                <td className="px-3 py-2 whitespace-nowrap">{fechaHora(c.creado_en)}</td>
                <td className="px-3 py-2 text-right">
                  <Boton variante="fantasma" className="text-sm px-2 py-1.5" onClick={() => setPinDe(c)} aria-label={`Restablecer PIN de ${c.nombre}`}><Icono nombre="password" /> PIN</Boton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tarjeta>
      <Modal abierto={!!pinDe} onCerrar={() => setPinDe(null)} titulo={`Restablecer PIN · ${pinDe?.nombre ?? ""}`}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const pin = new FormData(e.currentTarget).get("pin");
            try {
              await api(`/api/admin/clientes/${pinDe.id}/pin`, { cuerpo: { pin } });
              avisar("PIN restablecido. Pídele al cliente que lo cambie en su perfil.");
              setPinDe(null);
            } catch (err: any) {
              avisar(err.message, "error");
            }
          }}
        >
          <p className="text-sm text-cafe/70">Hazlo solo con el cliente presente en el local. Celular: <strong>{pinDe?.celular}</strong></p>
          <input name="pin" required inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} className="w-full rounded-xl border border-cafe/20 bg-white px-4 py-3 tracking-[0.4em]" placeholder="4 a 6 dígitos" />
          <Boton type="submit" className="w-full">Guardar PIN</Boton>
        </form>
      </Modal>
    </div>
  );
}

const ROLES: Record<string, string> = { mozo: "Mozo", cocinero: "Cocina", admin: "Administrador" };

function Personal() {
  const { datos, error, cargar } = useDatos<{ personal: any[] }>("/api/admin/personal");
  const [nuevo, setNuevo] = useState(false);
  const [pinDe, setPinDe] = useState<any>(null);

  async function cambiar(id: number, cuerpo: Record<string, unknown>, ok: string) {
    try {
      await api(`/api/admin/personal/${id}`, { metodo: "PATCH", cuerpo });
      avisar(ok);
      cargar();
    } catch (e: any) {
      avisar(e.message, "error");
    }
  }

  if (error) return <MensajeError texto={error} onReintentar={cargar} />;
  if (!datos) return <Cargando />;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Personal y roles</h2>
        <Boton onClick={() => setNuevo(true)}><Icono nombre="person_add" /> Agregar</Boton>
      </div>
      <Tarjeta className="divide-y divide-cafe/10">
        {datos.personal.map((u) => (
          <div key={u.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${u.activo ? "" : "opacity-50"}`}>
            <div className="flex-1 min-w-40">
              <div className="font-semibold">{u.nombre}</div>
              <div className="text-xs text-cafe/60">usuario: {u.usuario}</div>
            </div>
            <select className="rounded-lg border border-cafe/20 bg-white px-2 py-1.5 text-sm" value={u.rol} onChange={(e) => cambiar(u.id, { rol: e.target.value }, "Rol actualizado")} aria-label={`Rol de ${u.nombre}`}>
              {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <Boton variante="fantasma" className="text-sm px-2 py-1.5" onClick={() => setPinDe(u)}><Icono nombre="password" /> PIN</Boton>
            <Boton variante={u.activo ? "peligro" : "secundario"} className="text-sm px-3 py-1.5" onClick={() => cambiar(u.id, { activo: !u.activo }, u.activo ? "Acceso desactivado" : "Acceso activado")}>
              {u.activo ? "Desactivar" : "Activar"}
            </Boton>
          </div>
        ))}
      </Tarjeta>
      <Modal abierto={nuevo} onCerrar={() => setNuevo(false)} titulo="Agregar personal">
        <FormPersonal onListo={() => { setNuevo(false); cargar(); }} />
      </Modal>
      <Modal abierto={!!pinDe} onCerrar={() => setPinDe(null)} titulo={`Nuevo PIN · ${pinDe?.nombre ?? ""}`}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const pin = new FormData(e.currentTarget).get("pin");
            await cambiar(pinDe.id, { pin }, "PIN actualizado");
            setPinDe(null);
          }}
        >
          <input name="pin" required inputMode="numeric" pattern="\d{4,8}" maxLength={8} className="w-full rounded-xl border border-cafe/20 bg-white px-4 py-3 tracking-[0.4em]" placeholder="4 a 8 dígitos" />
          <Boton type="submit" className="w-full">Guardar PIN</Boton>
        </form>
      </Modal>
    </div>
  );
}

function FormPersonal({ onListo }: { onListo: () => void }) {
  const [f, setF] = useState({ nombre: "", usuario: "", pin: "", rol: "mozo" });
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const campo = "mt-1 w-full rounded-xl border border-cafe/20 bg-white px-3 py-2.5";
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setOcupado(true);
        setError("");
        try {
          await api("/api/admin/personal", { cuerpo: f });
          avisar("Personal agregado");
          onListo();
        } catch (err: any) {
          setError(err.message);
        } finally {
          setOcupado(false);
        }
      }}
    >
      <label className="block text-sm font-medium">Nombre<input required className={campo} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
      <label className="block text-sm font-medium">Usuario<input required autoCapitalize="none" className={campo} value={f.usuario} onChange={(e) => setF({ ...f, usuario: e.target.value })} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium">PIN<input required inputMode="numeric" pattern="\d{4,8}" maxLength={8} className={campo} value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, "") })} /></label>
        <label className="block text-sm font-medium">Rol
          <select className={campo} value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      {error && <MensajeError texto={error} />}
      <Boton type="submit" className="w-full" cargando={ocupado}>Agregar</Boton>
    </form>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { api, soles, type Categoria, type Plato } from "../api";
import { Cargando, Encabezado, Icono, Insignia, MensajeError, NavCliente, Separador } from "../componentes";
import { useSesion } from "../sesion";

export default function Carta() {
  const { sesion } = useSesion();
  const [datos, setDatos] = useState<{ categorias: Categoria[]; platos: Plato[] } | null>(null);
  const [error, setError] = useState("");
  const [filtro, setFiltro] = useState<number | null>(null);

  const cargar = () => {
    setError("");
    api("/api/carta").then(setDatos).catch((e) => setError(e.message));
  };
  useEffect(cargar, []);

  const destacado = datos?.platos.find((p) => p.destacado);
  const secciones = useMemo(() => {
    if (!datos) return [];
    return datos.categorias
      .filter((c) => filtro === null || c.id === filtro)
      .map((c) => ({ ...c, platos: datos.platos.filter((p) => p.categoria_id === c.id && !p.destacado) }))
      .filter((c) => c.platos.length);
  }, [datos, filtro]);

  const esCliente = sesion?.rol === "cliente";

  return (
    <div className={esCliente ? "pb-28" : "pb-10"}>
      <Encabezado
        derecha={
          esCliente ? null : (
            <Link to="/" className="text-sm font-semibold text-terracota flex items-center gap-1">
              <Icono nombre="login" className="text-[20px]" /> Entrar
            </Link>
          )
        }
      />
      <main className="max-w-md mx-auto px-4 pt-4 space-y-5">
        {error && <MensajeError texto={error} onReintentar={cargar} />}
        {!datos && !error && <Cargando texto="Preparando la carta…" />}

        {destacado && (
          <section aria-label="Menú del día" className="puerta-inca bg-white rounded-b-2xl shadow-md overflow-hidden">
            <div className="tocapus" />
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Insignia tono="aji">
                    <Icono nombre="today" className="text-[14px] text-terracota" lleno /> Hoy
                  </Insignia>
                  <span className={`text-xs font-medium ${destacado.disponible ? "text-hierba" : "text-neutral-500"}`}>
                    {destacado.disponible ? "Disponible ahora" : "Agotado por hoy"}
                  </span>
                </div>
                <h1 className="text-2xl font-bold leading-tight">{destacado.nombre}</h1>
                <p className="text-sm text-cafe/80">{destacado.descripcion}</p>
              </div>
              <div className="shrink-0 flex flex-col items-end bg-crema px-3.5 py-2.5 rounded-xl border border-aji/30">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-cafe/60">Precio</span>
                <span className="font-titulo text-xl font-extrabold text-terracota">{soles(destacado.precio)}</span>
              </div>
            </div>
            <div className="tocapus opacity-80" />
          </section>
        )}

        {datos && (
          <nav aria-label="Categorías de la carta" className="-mx-4 px-4 flex gap-2.5 overflow-x-auto py-1 [scrollbar-width:none]">
            {[{ id: null as number | null, nombre: "Todo" }, ...datos.categorias.filter((c) => datos.platos.some((p) => p.categoria_id === c.id && !p.destacado))].map((c) => (
              <button
                key={c.nombre}
                onClick={() => setFiltro(c.id)}
                aria-pressed={filtro === c.id}
                className={`anden shrink-0 px-5 py-2 text-sm font-medium shadow-sm transition ${filtro === c.id ? "bg-terracota text-white font-semibold" : "bg-white text-cafe hover:bg-terracota/10"}`}
              >
                {c.nombre}
              </button>
            ))}
          </nav>
        )}

        {datos && (
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold">Nuestra carta</h2>
            <span className="text-xs text-cafe/70 flex items-center gap-1">
              <Icono nombre="room_service" className="text-[15px] text-terracota" /> Pide directo al mozo
            </span>
          </div>
        )}

        {secciones.map((s) => (
          <section key={s.id} aria-label={s.nombre} className="space-y-3.5">
            <Separador texto={s.nombre} />
            {s.platos.map((p) => (
              <TarjetaPlato key={p.id} plato={p} />
            ))}
          </section>
        ))}
      </main>
      {esCliente && <NavCliente />}
    </div>
  );
}

function TarjetaPlato({ plato: p }: { plato: Plato }) {
  const agotado = !p.disponible;
  return (
    <article className={`flex gap-3.5 p-3 rounded-2xl shadow-sm ${agotado ? "bg-neutral-100/90 opacity-75" : "bg-white"}`}>
      {p.foto ? (
        <img src={p.foto} alt={p.nombre} loading="lazy" className={`ventana-inca w-24 h-24 object-cover shrink-0 bg-arena ${agotado ? "grayscale" : ""}`} />
      ) : (
        <div className="ventana-inca w-24 h-24 shrink-0 bg-arena grid place-items-center text-terracota/50">
          <Icono nombre="local_cafe" className="text-[36px]" />
        </div>
      )}
      <div className="flex flex-col justify-between flex-1 min-w-0 py-0.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className={`text-base font-bold leading-snug ${agotado ? "text-neutral-600" : ""}`}>{p.nombre}</h3>
            <Insignia tono={agotado ? "gris" : "verde"}>{agotado ? "Agotado" : "Disponible"}</Insignia>
          </div>
          <p className={`text-xs mt-1 line-clamp-2 ${agotado ? "text-neutral-500" : "text-cafe/75"}`}>{p.descripcion}</p>
        </div>
        <span className={`font-titulo text-base font-bold mt-2 ${agotado ? "text-neutral-500" : "text-terracota"}`}>{soles(p.precio)}</span>
      </div>
    </article>
  );
}

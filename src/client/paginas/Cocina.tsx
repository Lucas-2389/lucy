import { useCallback, useEffect, useRef, useState } from "react";
import { api, hora, minutosDesde } from "../api";
import { Boton, Cargando, Icono, MensajeError, avisar, useCadaTanto } from "../componentes";
import { BarraPersonal } from "../Personal";

interface Comanda {
  id: number;
  estado: "pendiente" | "preparacion" | "lista" | "entregada";
  enviada_en: string;
  actualizada_en: string;
  mesa: number;
  mozo: string;
  items: { plato: string; cantidad: number; observacion: string; comensal: number; comensal_nombre: string | null }[];
}

const COLUMNAS = [
  { estado: "pendiente", titulo: "Pendiente", icono: "schedule", color: "bg-aji", siguiente: "preparacion", boton: "Empezar a preparar" },
  { estado: "preparacion", titulo: "En preparación", icono: "skillet", color: "bg-terracota", siguiente: "lista", boton: "Marcar lista" },
  { estado: "lista", titulo: "Lista · esperando mozo", icono: "notifications_active", color: "bg-hierba", siguiente: null, boton: null },
] as const;

/** RF-04: tablero kanban de cocina (tablet) */
export default function Cocina() {
  const [comandas, setComandas] = useState<Comanda[] | null>(null);
  const [error, setError] = useState("");
  const [moviendo, setMoviendo] = useState<number | null>(null);
  const conocidas = useRef<Set<number> | null>(null);
  const [, refrescarReloj] = useState(0);

  const cargar = useCallback(() => {
    api<{ comandas: Comanda[] }>("/api/cocina")
      .then((r) => {
        const nuevas = r.comandas.filter((c) => c.estado === "pendiente" && conocidas.current && !conocidas.current.has(c.id));
        if (nuevas.length) avisar(`Nueva comanda: mesa ${nuevas.map((c) => c.mesa).join(", ")}`);
        conocidas.current = new Set(r.comandas.map((c) => c.id));
        setComandas(r.comandas);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(cargar, [cargar]);
  useCadaTanto(cargar, 5000);
  useCadaTanto(useCallback(() => refrescarReloj((x) => x + 1), []), 30000);

  async function mover(c: Comanda, estado: string) {
    setMoviendo(c.id);
    try {
      await api(`/api/comandas/${c.id}`, { metodo: "PATCH", cuerpo: { estado } });
      if (estado === "lista") avisar(`Mesa ${c.mesa}: aviso enviado al mozo`);
      cargar();
    } catch (e: any) {
      avisar(e.message, "error");
      cargar();
    } finally {
      setMoviendo(null);
    }
  }

  const entregadas = comandas?.filter((c) => c.estado === "entregada") ?? [];

  return (
    <div className="min-h-dvh pb-8">
      <BarraPersonal titulo="Cocina · Mama Lucy" subtitulo="Comandas del día · se actualiza sola" ancho="max-w-7xl" />
      <main className="max-w-7xl mx-auto px-4 pt-4">
        {error && <MensajeError texto={error} onReintentar={cargar} />}
        {!comandas && !error && <Cargando />}
        {comandas && (
          <div className="grid gap-4 md:grid-cols-3">
            {COLUMNAS.map((col) => {
              const lista = comandas.filter((c) => c.estado === col.estado);
              return (
                <section key={col.estado} className="bg-arena/70 rounded-2xl p-3 min-h-[60vh]" aria-label={col.titulo}>
                  <h2 className="flex items-center gap-2 px-1 pb-3 text-lg font-bold">
                    <span className={`w-3 h-3 rounded-full ${col.color}`} />
                    {col.titulo}
                    <span className="ml-auto text-sm font-sans bg-white rounded-full px-2.5 py-0.5">{lista.length}</span>
                  </h2>
                  <div className="space-y-3">
                    {lista.length === 0 && <p className="text-sm text-cafe/50 text-center py-8">Sin comandas</p>}
                    {lista.map((c) => {
                      const min = minutosDesde(c.enviada_en);
                      return (
                        <article key={c.id} className="bg-white rounded-2xl shadow-sm overflow-hidden aparecer">
                          <div className={`h-1.5 ${col.color}`} />
                          <div className="p-4 space-y-3">
                            <div className="flex items-baseline justify-between">
                              <div className="font-titulo text-2xl font-bold">Mesa {c.mesa}</div>
                              <div className={`text-sm font-semibold ${min >= 20 && c.estado !== "lista" ? "text-red-700" : "text-cafe/60"}`}>
                                <Icono nombre="timer" className="text-[16px]" /> {min} min
                              </div>
                            </div>
                            <ul className="space-y-1.5">
                              {c.items.map((it, i) => (
                                <li key={i} className="text-base">
                                  <span className="font-bold text-terracota">{it.cantidad}×</span> {it.plato}
                                  <span className="text-xs text-cafe/50"> · C{it.comensal}{it.comensal_nombre ? ` ${it.comensal_nombre}` : ""}</span>
                                  {it.observacion && <div className="ml-6 text-sm font-semibold text-red-800 bg-red-50 rounded px-2 py-0.5 inline-block">⚠ {it.observacion}</div>}
                                </li>
                              ))}
                            </ul>
                            <div className="text-xs text-cafe/50">Enviada {hora(c.enviada_en)} · {c.mozo}</div>
                            {col.siguiente && (
                              <Boton variante={col.siguiente === "lista" ? "exito" : "primario"} className="w-full py-3" cargando={moviendo === c.id} onClick={() => mover(c, col.siguiente!)}>
                                {col.boton}
                              </Boton>
                            )}
                            {c.estado === "lista" && <p className="text-sm text-hierba font-semibold text-center">El mozo ya recibió el aviso</p>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
        {entregadas.length > 0 && (
          <p className="mt-4 text-sm text-cafe/60">
            Entregadas en los últimos 20 min: {entregadas.map((c) => `Mesa ${c.mesa} (${hora(c.actualizada_en)})`).join(" · ")}
          </p>
        )}
      </main>
    </div>
  );
}

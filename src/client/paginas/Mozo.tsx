import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api, minutosDesde, soles } from "../api";
import { Boton, Cargando, Icono, MensajeError, Modal, useCadaTanto } from "../componentes";
import { BarraPersonal } from "../Personal";
import { useSesion } from "../sesion";
import { BannerAvisos } from "./avisos";

interface Mesa {
  id: number;
  numero: number;
  zona: string;
  atencion_id: number | null;
  abierta_en: string | null;
  mozo: string | null;
  comensales: number;
  total: number;
  listas: number;
  en_cocina: number;
}

export default function Mozo() {
  const { sesion } = useSesion();
  const navegar = useNavigate();
  const [mesas, setMesas] = useState<Mesa[] | null>(null);
  const [error, setError] = useState("");
  const [abrir, setAbrir] = useState<Mesa | null>(null);
  const [n, setN] = useState(2);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(() => {
    api<{ mesas: Mesa[] }>("/api/mesas").then((r) => { setMesas(r.mesas); setError(""); }).catch((e) => setError(e.message));
  }, []);
  useEffect(cargar, [cargar]);
  useCadaTanto(cargar, 5000);

  async function abrirAtencion() {
    if (!abrir) return;
    setEnviando(true);
    try {
      const r = await api<{ id: number }>("/api/atenciones", { cuerpo: { mesa_id: abrir.id, comensales: n } });
      navegar(`/mozo/atencion/${r.id}`);
    } catch (e: any) {
      setError(e.message);
      setAbrir(null);
      cargar();
    } finally {
      setEnviando(false);
    }
  }

  const ocupadas = mesas?.filter((m) => m.atencion_id).length ?? 0;

  return (
    <div className="pb-10">
      <BarraPersonal titulo="Salón principal" subtitulo={`${sesion?.nombre} · ${ocupadas === 0 ? "sin mesas abiertas" : ocupadas === 1 ? "1 mesa abierta" : `${ocupadas} mesas abiertas`}`} />
      <BannerAvisos />
      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        {error && <MensajeError texto={error} onReintentar={cargar} />}
        {!mesas && !error && <Cargando />}
        <div className="grid grid-cols-2 gap-3">
          {mesas?.map((m) => {
            const libre = !m.atencion_id;
            return (
              <button
                key={m.id}
                onClick={() => (libre ? (setN(2), setAbrir(m)) : navegar(`/mozo/atencion/${m.atencion_id}`))}
                className={`relative text-left rounded-2xl p-4 shadow-sm border transition active:scale-[0.98] ${
                  libre ? "bg-white border-cafe/10 hover:border-terracota/40" : "bg-terracota/10 border-terracota/30"
                }`}
              >
                {m.listas > 0 && (
                  <span className="absolute -top-2 -right-2 latido bg-hierba text-white text-xs font-bold rounded-full px-2 py-1 shadow flex items-center gap-1">
                    <Icono nombre="notifications_active" className="text-[14px]" lleno /> Listo
                  </span>
                )}
                <div className="font-titulo text-2xl font-bold">Mesa {m.numero}</div>
                {libre ? (
                  <div className="text-sm text-hierba font-medium mt-1 flex items-center gap-1">
                    <Icono nombre="add_circle" className="text-[18px]" /> Libre · abrir
                  </div>
                ) : (
                  <div className="text-sm text-cafe/80 mt-1 space-y-0.5">
                    <div>{m.comensales} {m.comensales === 1 ? "comensal" : "comensales"} · {soles(m.total)}</div>
                    <div className="text-xs text-cafe/60">
                      {m.mozo} · hace {minutosDesde(m.abierta_en!)} min
                      {m.en_cocina > 0 && <span className="text-aji font-semibold"> · en cocina</span>}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </main>

      <Modal abierto={!!abrir} onCerrar={() => setAbrir(null)} titulo={`Abrir mesa ${abrir?.numero ?? ""}`}>
        <div className="space-y-5">
          <p className="text-sm text-cafe/75">¿Cuántos comensales hay? Podrás agregar más después.</p>
          <div className="flex items-center justify-center gap-6">
            <button className="w-14 h-14 rounded-full bg-arena text-2xl font-bold disabled:opacity-40" onClick={() => setN((x) => Math.max(1, x - 1))} disabled={n <= 1} aria-label="Menos comensales">−</button>
            <span className="font-titulo text-5xl font-bold w-16 text-center" aria-live="polite">{n}</span>
            <button className="w-14 h-14 rounded-full bg-terracota text-white text-2xl font-bold" onClick={() => setN((x) => Math.min(20, x + 1))} aria-label="Más comensales">+</button>
          </div>
          <Boton className="w-full py-3" onClick={abrirAtencion} cargando={enviando}>
            Abrir atención
          </Boton>
        </div>
      </Modal>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, hora } from "../api";
import { Icono, useCadaTanto } from "../componentes";

interface Aviso {
  id: number;
  atencion_id: number;
  mesa: number;
  actualizada_en: string;
  mio: boolean;
}

/** RF-05: aviso en tiempo real (consulta cada 5 s) cuando cocina marca una comanda como lista */
export function BannerAvisos({ ocultarAtencion }: { ocultarAtencion?: number }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const vistos = useRef<Set<number> | null>(null);

  const cargar = useCallback(() => {
    api<{ avisos: Aviso[] }>("/api/avisos")
      .then((r) => {
        const nuevos = r.avisos.filter((a) => vistos.current && !vistos.current.has(a.id));
        if (nuevos.length) {
          navigator.vibrate?.([120, 60, 120]);
          sonar();
        }
        vistos.current = new Set(r.avisos.map((a) => a.id));
        setAvisos(r.avisos);
      })
      .catch(() => {});
  }, []);
  useEffect(cargar, [cargar]);
  useCadaTanto(cargar, 5000);

  const visibles = avisos.filter((a) => a.atencion_id !== ocultarAtencion);
  if (!visibles.length) return null;
  return (
    <div className="sticky top-[73px] z-20 space-y-px">
      {visibles.map((a) => (
        <Link key={a.id} to={`/mozo/atencion/${a.atencion_id}`} className="aparecer flex items-center gap-3 bg-hierba text-white px-4 py-3 shadow">
          <Icono nombre="notifications_active" lleno className="latido" />
          <span className="flex-1 font-semibold">Mesa {a.mesa}: pedido LISTO para recoger{a.mio ? "" : " (otro mozo)"}</span>
          <span className="text-xs bg-white/20 rounded-full px-2 py-0.5">{hora(a.actualizada_en)}</span>
        </Link>
      ))}
    </div>
  );
}

function sonar() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    o.start();
    o.stop(ctx.currentTime + 0.5);
  } catch {
    /* el navegador puede bloquear el audio sin interacción previa */
  }
}

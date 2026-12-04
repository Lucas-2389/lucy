import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Boton, Icono } from "./componentes";

/**
 * Lee el QR del cliente con la cámara del celular (jsQR).
 * Si no hay cámara o no hay permiso, el mozo puede escribir el código impreso debajo del QR.
 */
export function EscanerQr({ onLeido, ocupado }: { onLeido: (codigo: string) => void; ocupado?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [estado, setEstado] = useState<"iniciando" | "activo" | "sin-camara">("iniciando");
  const [manual, setManual] = useState("");
  const leido = useRef(false);
  const onLeidoRef = useRef(onLeido);
  onLeidoRef.current = onLeido;

  useEffect(() => {
    let flujo: MediaStream | null = null;
    let raf = 0;
    let vivo = true;
    leido.current = false;

    async function iniciar() {
      if (!navigator.mediaDevices?.getUserMedia) return setEstado("sin-camara");
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!vivo) return flujo.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = flujo;
        await v.play();
        setEstado("activo");
        const ctx = lienzo.current!.getContext("2d", { willReadFrequently: true })!;
        const ciclo = () => {
          if (!vivo) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA && !leido.current) {
            const w = v.videoWidth, h = v.videoHeight;
            lienzo.current!.width = w;
            lienzo.current!.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            if (r?.data) {
              leido.current = true;
              navigator.vibrate?.(80);
              onLeidoRef.current(r.data.trim());
            }
          }
          raf = requestAnimationFrame(ciclo);
        };
        raf = requestAnimationFrame(ciclo);
      } catch {
        if (vivo) setEstado("sin-camara");
      }
    }
    iniciar();
    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Permite volver a leer si el intento anterior falló
  useEffect(() => {
    if (!ocupado) {
      const t = setTimeout(() => (leido.current = false), 1500);
      return () => clearTimeout(t);
    }
  }, [ocupado]);

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-cafe">
        <video ref={video} playsInline muted className={`w-full h-full object-cover ${estado === "activo" ? "" : "hidden"}`} />
        <canvas ref={lienzo} className="hidden" />
        {estado === "activo" && (
          <div className="absolute inset-[14%] border-4 border-aji rounded-2xl shadow-[0_0_0_9999px_rgba(59,42,32,0.45)] pointer-events-none" />
        )}
        {estado !== "activo" && (
          <div className="absolute inset-0 grid place-items-center text-center text-crema/80 p-6 text-sm">
            {estado === "iniciando" ? (
              "Abriendo la cámara…"
            ) : (
              <div className="space-y-2">
                <Icono nombre="no_photography" className="text-[40px]" />
                <p>No se pudo usar la cámara. Escribe el código que aparece debajo del QR del cliente.</p>
              </div>
            )}
          </div>
        )}
        {ocupado && <div className="absolute inset-0 bg-cafe/50 grid place-items-center text-white font-semibold">Verificando…</div>}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) onLeido(manual.trim());
        }}
      >
        <input
          className="flex-1 min-w-0 rounded-xl border border-cafe/20 bg-white px-3 py-2.5 font-mono uppercase tracking-wider outline-none focus:border-terracota"
          placeholder="ML-CARLA-XXXXXX"
          aria-label="Código del cliente"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
        />
        <Boton type="submit" variante="secundario" disabled={ocupado || !manual.trim()}>
          Validar
        </Boton>
      </form>
    </div>
  );
}

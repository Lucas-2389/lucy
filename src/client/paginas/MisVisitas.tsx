import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import QRCode from "qrcode";
import { api, fechaCorta, soles } from "../api";
import { Cargando, Encabezado, Icono, Inti, Insignia, MensajeError, NavCliente, Tarjeta, useCadaTanto } from "../componentes";

interface Datos {
  cliente: { nombre: string; celular: string; qr_token: string };
  progreso: {
    enCiclo: number;
    meta: number;
    tieneDescuento: boolean;
    totalValidadas: number;
    canjes: number;
    historial: { id: number; fecha: string; consumo: number; descuento: number; canje: number; validada_por_nombre: string | null }[];
  };
  visitaHoy: string | null;
}

export default function MisVisitas() {
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState("");
  const { hash } = useLocation();
  const qrRef = useRef<HTMLDivElement>(null);

  const cargar = useCallback(() => {
    api<Datos>("/api/cliente/progreso").then((r) => { setD(r); setError(""); }).catch((e) => setError(e.message));
  }, []);
  useEffect(cargar, [cargar]);
  // Mientras muestra su QR, el cliente ve en vivo cuando el mozo lo valida
  useCadaTanto(cargar, 5000);

  useEffect(() => {
    if (d && hash === "#qr") qrRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [d, hash]);

  const p = d?.progreso;
  // Visitas del ciclo actual, de la más antigua a la más nueva
  const delCiclo = p ? p.historial.slice(0, p.enCiclo).reverse() : [];

  return (
    <div className="pb-28">
      <Encabezado subtitulo={d ? `Hola, ${d.cliente.nombre.split(" ")[0]}` : undefined} />
      <main className="max-w-md mx-auto px-4 pt-4 space-y-5">
        {error && <MensajeError texto={error} onReintentar={cargar} />}
        {!d && !error && <Cargando />}
        {d && p && (
          <>
            <div className="rounded-2xl bg-terracota/10 border border-terracota/20 p-4 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-terracota text-white grid place-items-center shrink-0">
                <Icono nombre="loyalty" className="text-[28px]" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-terracota">Club del Sol Inca</h1>
                <p className="text-sm text-cafe/80">Suma una visita por día y en la 6.ª tu consumo tiene 20 % de descuento.</p>
              </div>
            </div>

            <Tarjeta className="p-5">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Icono nombre="landscape" className="text-terracota" /> Tu pirámide de visitas
                </h2>
                <Insignia tono="terracota">
                  {p.enCiclo} / {p.meta}
                </Insignia>
              </div>
              <Usnu enCiclo={p.enCiclo} meta={p.meta} fechas={delCiclo.map((v) => v.fecha)} tieneDescuento={p.tieneDescuento} />
              <div className="mt-5 rounded-2xl bg-crema border border-cafe/10 p-4 text-center">
                {p.tieneDescuento ? (
                  <p className="font-titulo text-lg font-bold text-hierba">¡Tu próxima visita tiene 20 % de descuento!</p>
                ) : (
                  <p className="font-titulo text-lg font-bold text-terracota">
                    Llevas {p.enCiclo} de {p.meta} visitas. {p.meta - p.enCiclo === 1 ? "¡Falta 1 para tu descuento!" : `¡Faltan ${p.meta - p.enCiclo} para tu descuento!`}
                  </p>
                )}
                <p className="text-xs text-cafe/70 mt-1">Se cuenta una visita por día de consumo en el local.</p>
              </div>
            </Tarjeta>

            <div ref={qrRef} id="qr">
              <Tarjeta className="p-5 text-center">
                <span className="inline-block px-3 py-1 rounded-full bg-terracota/10 text-terracota text-xs font-bold tracking-widest">PASE DE VISITA</span>
                <h2 className="text-2xl font-bold mt-2">Muestra este código al mozo</h2>
                <CodigoQr valor={d.cliente.qr_token} />
                <p className="font-mono text-sm tracking-wider text-cafe/70">{d.cliente.qr_token}</p>
                <div className={`mt-4 rounded-xl px-4 py-2.5 text-sm ${d.visitaHoy === "validada" ? "bg-hierba/15 text-hierba font-semibold" : "bg-crema text-cafe/80"}`}>
                  {d.visitaHoy === "validada" ? (
                    <span className="flex items-center justify-center gap-1.5"><Icono nombre="verified" lleno /> Tu visita de hoy ya está validada</span>
                  ) : d.visitaHoy === "pendiente" ? (
                    "El mozo escaneó tu código. Falta que confirme la validación."
                  ) : (
                    <>Vincula tu consumo de hoy · <span className="text-terracota font-semibold">Válido hasta cerrar la cuenta</span></>
                  )}
                </div>
              </Tarjeta>
            </div>

            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Icono nombre="history" className="text-terracota" /> Historial de visitas
                </h2>
                <span className="text-xs text-cafe/60">{p.totalValidadas} en total</span>
              </div>
              {p.historial.length === 0 && <p className="text-sm text-cafe/70 px-1">Aún no tienes visitas validadas. ¡Te esperamos!</p>}
              {p.historial.map((v) => (
                <Tarjeta key={v.id} className="p-4 flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-full grid place-items-center shrink-0 ${v.canje ? "bg-aji/25 text-cafe" : "bg-terracota/10 text-terracota"}`}>
                    <Icono nombre={v.canje ? "redeem" : "qr_code_2"} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold">{v.canje ? "Visita con 20 % de descuento" : "Visita validada"}</div>
                    <div className="text-sm text-cafe/70">
                      {fechaCorta(v.fecha)} · {soles(v.consumo - v.descuento)}
                      {v.canje ? <span className="text-hierba"> (ahorraste {soles(v.descuento)})</span> : null}
                    </div>
                  </div>
                  <Insignia tono="verde"><Icono nombre="check_circle" className="text-[14px]" /> Validado</Insignia>
                </Tarjeta>
              ))}
            </section>
          </>
        )}
      </main>
      <NavCliente />
    </div>
  );
}

/** Pirámide escalonada (usnu): la base es la visita 1, la cima es el descuento */
function Usnu({ enCiclo, meta, fechas, tieneDescuento }: { enCiclo: number; meta: number; fechas: string[]; tieneDescuento: boolean }) {
  const niveles = Array.from({ length: meta }, (_, i) => i).reverse(); // de arriba (meta-1) a la base (0)
  return (
    <div className="flex flex-col items-center gap-1.5" role="img" aria-label={`${enCiclo} de ${meta} visitas`}>
      <div className={`flex items-center justify-center gap-2 h-11 rounded-t-xl text-sm font-bold whitespace-nowrap px-2 shadow ${tieneDescuento ? "bg-gradient-to-b from-aji to-[#E0B400] text-cafe latido" : "bg-aji/30 text-cafe/50"}`} style={{ width: "60%" }}>
        <Inti className="w-5 h-5" /> 20 % de descuento
      </div>
      {niveles.map((i) => {
        const hecha = i < enCiclo;
        // la base (visita 1) ocupa todo el ancho y cada nivel superior se angosta, como un usnu
        const ancho = 100 - (i * 36) / Math.max(1, meta - 1);
        return (
          <div
            key={i}
            className={`flex items-center justify-between px-4 h-10 rounded-md text-sm font-semibold transition ${hecha ? "bg-terracota text-white shadow" : "bg-arena text-cafe/45 border border-cafe/10"}`}
            style={{ width: `${ancho}%` }}
          >
            <span>{hecha ? `Visita ${i + 1}${i === 0 ? " (base)" : ""}` : `Nivel ${i + 1} · Pendiente`}</span>
            {hecha && fechas[i] && <span className="text-[11px] bg-white/20 rounded-full px-2 py-0.5">{fechaCorta(fechas[i]).replace(/ de \d{4}|\s\d{4}/, "")}</span>}
          </div>
        );
      })}
    </div>
  );
}

function CodigoQr({ valor }: { valor: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(valor, { margin: 1, width: 480, color: { dark: "#3B2A20", light: "#FFFFFF" }, errorCorrectionLevel: "M" }).then(setSrc);
  }, [valor]);
  return (
    <div className="my-5 mx-auto w-64 rounded-2xl border-4 border-terracota/30 bg-arena p-4">
      <div className="bg-white rounded-xl p-3">{src ? <img src={src} alt={`Código QR ${valor}`} className="w-full h-auto" /> : <div className="aspect-square" />}</div>
    </div>
  );
}

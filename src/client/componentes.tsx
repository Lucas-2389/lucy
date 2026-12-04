import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, useLocation } from "react-router";

export function Icono({ nombre, lleno, className = "" }: { nombre: string; lleno?: boolean; className?: string }) {
  return <span className={`material-symbols-outlined ${lleno ? "icono-lleno" : ""} ${className}`} aria-hidden="true">{nombre}</span>;
}

export function Chakana({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M9 2h6v3h3v3h3v6h-3v3h-3v3H9v-3H6v-3H3V8h3V5h3V2zm2 5v3H8v4h3v3h2v-3h3v-4h-3V7h-2z" />
    </svg>
  );
}

export function Inti({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
      <circle cx="18" cy="18" r="7" />
      <path d="M18 2v5M18 29v5M2 18h5M29 18h5M6.7 6.7l3.5 3.5M25.8 25.8l3.5 3.5M29.3 6.7l-3.5 3.5M10.2 25.8l-3.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className = "w-10 h-10" }: { className?: string }) {
  return <img src="/logo-mama-lucy.webp" alt="Mama Lucy" className={`${className} rounded-full object-cover border-2 border-terracota bg-white`} />;
}

export function Marca({ subtitulo }: { subtitulo?: string }) {
  return (
    <div className="flex items-center gap-3">
      <Logo />
      <div className="relative">
        <Inti className="absolute -left-3 -top-2 w-9 h-9 text-aji/40 pointer-events-none" />
        <div className="relative font-titulo text-2xl font-bold tracking-tight text-terracota leading-none">Mama Lucy</div>
        {subtitulo && <div className="relative text-xs text-cafe/70 mt-0.5">{subtitulo}</div>}
      </div>
    </div>
  );
}

export function Encabezado({ subtitulo, derecha }: { subtitulo?: string; derecha?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 bg-crema/95 backdrop-blur muro-inca shadow-sm">
      <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
        <Marca subtitulo={subtitulo} />
        {derecha}
      </div>
    </header>
  );
}

export function Separador({ texto }: { texto: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <div className="flex-1 greca" />
      <span className="text-[11px] font-titulo font-bold uppercase tracking-wider text-cafe/70 flex items-center gap-1.5">
        <Chakana className="w-3.5 h-3.5 text-terracota" />
        {texto}
      </span>
      <div className="flex-1 greca" />
    </div>
  );
}

type Variante = "primario" | "secundario" | "fantasma" | "peligro" | "exito";
const VARIANTES: Record<Variante, string> = {
  primario: "bg-terracota text-white hover:bg-terracota-oscuro shadow-md",
  secundario: "bg-white text-terracota border border-terracota/30 hover:bg-terracota/5",
  fantasma: "bg-transparent text-cafe/80 hover:bg-cafe/5",
  peligro: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
  exito: "bg-hierba text-white hover:brightness-110 shadow-md",
};

export function Boton({ variante = "primario", className = "", cargando, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; cargando?: boolean }) {
  return (
    <button
      {...p}
      disabled={p.disabled || cargando}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#EADFD0] disabled:text-cafe/45 disabled:border-transparent disabled:shadow-none ${VARIANTES[variante]} ${className}`}
    >
      {cargando ? <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> : null}
      {children}
    </button>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-2xl shadow-sm border border-cafe/5 ${className}`}>{children}</div>;
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-cafe/60">
      <Chakana className="w-8 h-8 text-terracota animate-spin [animation-duration:2.5s]" />
      <span className="text-sm">{texto}</span>
    </div>
  );
}

export function MensajeError({ texto, onReintentar }: { texto: string; onReintentar?: () => void }) {
  return (
    <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm flex items-start gap-2">
      <Icono nombre="error" className="text-[20px]" />
      <div className="flex-1">{texto}</div>
      {onReintentar && (
        <button className="font-semibold underline" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Insignia({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "verde" | "aji" | "terracota" | "gris" }) {
  const t = {
    neutro: "bg-arena text-cafe",
    verde: "bg-hierba/15 text-hierba",
    aji: "bg-aji/20 text-cafe",
    terracota: "bg-terracota/15 text-terracota",
    gris: "bg-neutral-200 text-neutral-600",
  }[tono];
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${t}`}>{children}</span>;
}

/** Aviso flotante breve */
let emitir: ((t: string, tipo?: "ok" | "error") => void) | null = null;
export function avisar(texto: string, tipo: "ok" | "error" = "ok") {
  emitir?.(texto, tipo);
}
export function Avisos() {
  const [aviso, setAviso] = useState<{ texto: string; tipo: "ok" | "error"; id: number } | null>(null);
  useEffect(() => {
    emitir = (texto, tipo = "ok") => setAviso({ texto, tipo, id: Date.now() });
    return () => {
      emitir = null;
    };
  }, []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(t);
  }, [aviso]);
  if (!aviso) return null;
  return (
    <div key={aviso.id} role="status" className="fixed top-3 inset-x-0 z-[100] flex justify-center px-4 pointer-events-none">
      <div className={`aparecer pointer-events-auto max-w-sm rounded-xl px-4 py-3 shadow-lg text-sm font-medium flex items-center gap-2 ${aviso.tipo === "ok" ? "bg-hierba text-white" : "bg-red-700 text-white"}`}>
        <Icono nombre={aviso.tipo === "ok" ? "check_circle" : "error"} lleno />
        {aviso.texto}
      </div>
    </div>
  );
}

export function Modal({ abierto, onCerrar, titulo, children }: { abierto: boolean; onCerrar: () => void; titulo: string; children: ReactNode }) {
  useEffect(() => {
    if (!abierto) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-cafe/50 p-0 sm:p-4" onClick={onCerrar}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className="aparecer w-full sm:max-w-md bg-crema rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="tocapus rounded-t-3xl" />
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-xl font-bold">{titulo}</h2>
          <button onClick={onCerrar} className="p-1 rounded-full hover:bg-cafe/10" aria-label="Cerrar">
            <Icono nombre="close" />
          </button>
        </div>
        <div className="p-5 pt-3">{children}</div>
      </div>
    </div>
  );
}

export function NavCliente() {
  const { pathname, hash } = useLocation();
  const items = [
    { a: "/carta", icono: "restaurant_menu", texto: "Carta", activo: pathname === "/carta" },
    { a: "/visitas", icono: "landscape", texto: "Mis visitas", activo: pathname === "/visitas" && hash !== "#qr" },
    { a: "/visitas#qr", icono: "qr_code_2", texto: "Mi QR", activo: pathname === "/visitas" && hash === "#qr" },
    { a: "/perfil", icono: "person", texto: "Perfil", activo: pathname === "/perfil" },
  ];
  return (
    <nav aria-label="Navegación principal" className="fixed bottom-0 inset-x-0 z-40 bg-crema/95 backdrop-blur shadow-[0_-4px_16px_rgba(59,42,32,0.08)] rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-md mx-auto flex justify-around px-2 py-2">
        {items.map((i) => (
          <Link
            key={i.texto}
            to={i.a}
            aria-current={i.activo ? "page" : undefined}
            className={`flex flex-col items-center rounded-xl px-3 py-1.5 text-xs transition ${i.activo ? "bg-terracota/15 text-terracota font-semibold" : "text-cafe/70"}`}
          >
            <Icono nombre={i.icono} lleno={i.activo} className="text-[22px]" />
            {i.texto}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Ejecuta fn cada `ms` mientras la pestaña esté visible (tiempo real simple por consulta periódica). */
export function useCadaTanto(fn: () => void, ms: number) {
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") fn();
    }, ms);
    return () => clearInterval(t);
  }, [fn, ms]);
}

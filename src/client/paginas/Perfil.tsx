import { useNavigate } from "react-router";
import { Boton, Encabezado, Icono, NavCliente, Tarjeta } from "../componentes";
import { useSesion } from "../sesion";

export default function Perfil() {
  const { sesion, salir } = useSesion();
  const navegar = useNavigate();
  return (
    <div className="pb-28">
      <Encabezado />
      <main className="max-w-md mx-auto px-4 pt-6 space-y-4">
        <Tarjeta className="p-5 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-terracota/15 text-terracota grid place-items-center">
            <Icono nombre="person" className="text-[30px]" />
          </div>
          <div>
            <h1 className="text-xl font-bold">{sesion?.nombre}</h1>
            <p className="text-sm text-cafe/70">Cliente del Club del Sol Inca</p>
          </div>
        </Tarjeta>
        <Tarjeta className="p-5 text-sm text-cafe/80 space-y-2">
          <h2 className="font-titulo text-lg font-bold text-cafe">¿Cómo funciona?</h2>
          <p>1. Muestra tu QR al mozo cada vez que comas en Mama Lucy.</p>
          <p>2. Se cuenta una visita por día, cuando el mozo la valida.</p>
          <p>3. Tras 5 visitas, en la 6.ª tu consumo individual tiene 20 % de descuento. Luego el ciclo vuelve a empezar.</p>
        </Tarjeta>
        <Boton
          variante="peligro"
          className="w-full py-3"
          onClick={async () => {
            await salir();
            navegar("/");
          }}
        >
          <Icono nombre="logout" /> Cerrar sesión
        </Boton>
      </main>
      <NavCliente />
    </div>
  );
}

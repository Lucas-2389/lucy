# Mama Lucy — Sistema de atención y fidelización (proyecto académico)

Contexto para Claude Code. Léelo antes de trabajar en este proyecto.

## Qué es
Sistema web para el restaurante **Mama Lucy** (comida criolla peruana y menú del día).
Requisitos del docente: "sistema libre" (**no comercio electrónico**), usar "extensiones",
diseño del prototipo con **Google Stitch** y **todo desplegado en Cloudflare** (pidió D1 y R2).

- Sin pagos en línea, sin carrito, sin delivery. El cliente pide al mozo y paga en el local.
- Idioma: español. Moneda: soles (S/).

## Usuarios
| Rol | Qué hace |
|---|---|
| Cliente | Ve la carta en su celular, inicia sesión, ve su progreso de visitas y muestra su QR. |
| Mozo | Abre una atención por mesa, asigna platos a cada comensal, envía la comanda a cocina, recibe el aviso de "listo", escanea el QR y cobra. |
| Cocinero | Ve las comandas: Pendiente → En preparación → Lista (avisa al mozo). |
| Administrador | Gestiona la carta (precios, disponibilidad, fotos), el personal y los roles, y el historial de visitas y descuentos. |

## Requisitos funcionales
- RF-01 Carta digital: categorías, platos, descripción, precio en S/ y disponibilidad.
- RF-02 Atención por mesa con platos asignados a cada comensal (consumo individual).
- RF-03 Comanda a cocina: mesa, platos, cantidades y observaciones.
- RF-04 Cocina cambia el estado a *En preparación* y *Lista*.
- RF-05 Aviso en tiempo real al mozo cuando la comanda está lista; el mozo la marca como *Entregada*.
- RF-06 QR del cliente para vincularlo a su consumo.
- RF-07 El mozo o el admin escanea el QR y confirma la validación.
- RF-08 Se muestran las visitas previas y el descuento antes de cobrar, y se registra el beneficio usado.
- RF-09 El admin actualiza la carta y consulta qué se validó, cuándo y por quién.
- RF-10 Registro e inicio de sesión del cliente con **celular (9 dígitos) + PIN de 4 a 6 números**.
  Decidido el 2026-12-04 en lugar de correo + código: los correos tardan, caen en spam o no llegan.
  Si el cliente olvida su PIN, el admin lo restablece en el local (*Admin → Clientes → PIN*) y el cliente lo cambia en *Perfil*.

## Reglas de fidelización
1. Una visita = una comida por persona. Máximo **una visita por día** por cliente.
2. La visita cuenta cuando un mozo o admin valida el QR. Si se escanea de nuevo → "Ya validado".
3. Tras 5 visitas validadas, la **6.ª visita tiene 20 % de descuento** sobre el **consumo individual** del titular.
   Ejemplo: la mesa consume S/ 120 y a Carla le corresponden S/ 40 → descuento S/ 8 → Carla paga S/ 32. Los otros S/ 80 no cambian.
4. Tras el canje, el ciclo vuelve a 0. Un consumo cancelado no suma visitas.
5. Si dos empleados escanean a la vez, solo una validación debe aplicarse
   (UPDATE condicional en D1: `... WHERE estado = 'pendiente'` y comprobar `changes = 1`).

## Arquitectura (todo en Cloudflare)
| Parte | Servicio |
|---|---|
| Frontend (React + Vite + Tailwind) | Cloudflare Workers con archivos estáticos |
| API | Workers + Hono |
| Base de datos | **D1** (platos, mesas, usuarios/roles, atenciones, comandas, items por comensal, visitas, QR, descuentos) |
| Fotos de platos | **R2** |
| Tiempo real cocina ↔ mozo | Durable Objects (WebSockets); para un prototipo simple, consultar cada 5 s |
| Sesiones / caché | KV |
| Antibots en el registro | Turnstile |

## Diseño (Stitch)
- Proyecto de Stitch: **"Mama Lucy - Sistema de atención y fidelización"**, ID `15058416664293107342`.
- Sistema de diseño: `assets/15525082146930464674`.
- Estilo: **moderno inca / ayacuchano**: muro de piedra poligonal, usnu (pirámide escalonada), Inti (sol),
  chakana, tocapus, grecas escalonadas, andenes, quipu, llama y puertas trapezoidales.
- Paleta: terracota `#C0522D` (principal), amarillo ají `#E8A33D`, verde hierba `#4F7A3A`,
  crema `#FBF5EC` (fondo), café `#3B2A20` (texto).
- Tipografía: Playfair Display (títulos) e Inter (textos).
- Logo: `diseno/logo-mama-lucy.webp` (señora con pañuelo y olla de barro, vapor en forma de corazón, "MAMA LUCY · Comida criolla").

### Pantallas (`diseno/*.png` y su HTML en `diseno/html/`)
1. Bienvenida (cliente)
2. Carta (cliente). Terminada el 2026-12-04: sin bolsa de compras, estilo inca (muro de piedra, Inti, tocapus,
   pestañas escalonadas, grecas con chakana, fotos trapezoidales) y logo real incrustado. Versión anterior en `2-carta-v1.*`.
3. Mis visitas y QR (cliente): pirámide de visitas tipo usnu.
4. Tomar pedido (mozo)
5. Cocina (tablet, tablero kanban)
6. Validación y cobro (mozo)
7. Panel del administrador (escritorio)

En el HTML de Stitch el logo aparece como un marcador vacío: hay que reemplazarlo por `logo-mama-lucy.webp`.
Los nombres y datos de las pantallas son de ejemplo.

## Siguientes pasos
1. Crear un repositorio de GitHub y subir esta carpeta.
2. Crear el proyecto (Vite + React + Tailwind + Hono) a partir del HTML de `diseno/html/`.
3. Esquema de D1 y datos de prueba con los 6 platos: Puca picante S/ 18, Tallarín saltado S/ 20,
   Lomo saltado S/ 28, Mondongo S/ 18, Caldo de gallina S/ 16, Caldo de cordero S/ 18; menú del día S/ 15.
4. Bucket de R2 para las fotos.
5. Tiempo real cocina ↔ mozo.
6. Desplegar con `wrangler deploy` (requiere `wrangler login`).

## Pendientes con el docente
- Qué significa exactamente "extensiones" (por ahora se interpreta como los servicios de Cloudflare añadidos).
- Si las 5 visitas deben ser en días seguidos o en cualquier día (por ahora: cualquier día, máximo 1 por día).

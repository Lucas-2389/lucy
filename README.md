# Mama Lucy · Sistema de atención y fidelización

Sistema web del restaurante **Mama Lucy** (comida criolla peruana). No es comercio electrónico:
el cliente ve la carta y pide al mozo; se paga en el local. Todo corre en **Cloudflare**.

| Parte | Tecnología |
|---|---|
| Frontend | React + Vite + Tailwind (archivos estáticos en Workers) |
| API | Cloudflare Workers + Hono (`src/worker`) |
| Base de datos | **D1** (`db/schema.sql`, `db/seed.sql`) |
| Fotos de platos | **R2** (bucket `mama-lucy-fotos`) |
| Sesiones | **KV** (`SESIONES`) |
| Tiempo real cocina ↔ mozo | consulta cada 5 s (prototipo) |
| Diseño | Google Stitch (`diseno/`) |

## Pantallas

| Ruta | Quién | Qué hace |
|---|---|---|
| `/` | Cliente | Bienvenida, registro e inicio de sesión con correo + código de un solo uso |
| `/carta` | Todos | Carta con categorías, precios en S/ y disponibilidad |
| `/visitas` | Cliente | Pirámide de visitas (usnu), QR personal e historial |
| `/personal` | Personal | Acceso con usuario y PIN |
| `/mozo` | Mozo | Mesas del salón y avisos de “pedido listo” |
| `/mozo/atencion/:id` | Mozo | Pedido por comensal, comanda a cocina, escaneo del QR, validación y cobro |
| `/cocina` | Cocina | Tablero kanban: Pendiente → En preparación → Lista |
| `/admin` | Admin | Resumen, carta (precios, disponibilidad, fotos), validaciones, clientes y personal |

## Reglas de fidelización (implementadas en `src/worker/fidelizacion.ts`)

1. Una visita por cliente por día (índice único en D1).
2. La visita cuenta cuando un mozo o admin confirma la validación del QR. Si se escanea de nuevo: “Ya validado”.
3. Tras 5 visitas validadas, la 6.ª tiene **20 %** de descuento sobre el **consumo individual** del titular.
4. Tras el canje el ciclo vuelve a 0. Una atención anulada no suma visitas.
5. Si dos empleados confirman a la vez, solo una validación se aplica (`UPDATE … WHERE estado = 'pendiente'` y `changes = 1`).

## Usarlo en tu PC

Requisitos: Node.js 20 o superior.

```powershell
npm install
copy .dev.vars.example .dev.vars   # activa MODO_DEMO solo en tu PC
npm run db:local      # crea las tablas y los datos de prueba en D1 local
npm run fotos:local   # sube las fotos de fotos/platos/ al R2 local
npm run dev           # http://localhost:5173
```

### Cuentas de prueba

| Rol | Usuario | PIN |
|---|---|---|
| Administrador | `admin` | `1234` |
| Mozo | `rosa` o `juan` | `1111` |
| Cocina | `lucy` | `2222` |

Clientes: `carla@ejemplo.com` (5 visitas: su próxima visita tiene 20 %) y `pedro@ejemplo.com` (3 visitas).
Como en desarrollo no hay servicio de correo, el código de acceso aparece en pantalla (`MODO_DEMO`, definido solo en `.dev.vars` y solo en `localhost`).
Sus QR: `ML-CARLA-7F3K9Q` y `ML-PEDRO-2M8XRT` (se pueden escribir a mano si la cámara no está disponible).

### Probar el flujo completo

1. En una ventana entra como **rosa** (`/personal`) y abre la mesa 4 con 3 comensales.
2. Agrega platos a cada comensal y pulsa **Enviar comanda a cocina**.
3. En otra ventana entra como **lucy**: mueve la comanda a *En preparación* y luego a *Lista*.
4. El mozo recibe el aviso verde “pedido LISTO” y marca la comanda como *Entregada*.
5. **QR** → elige el comensal 1 → escribe `ML-CARLA-7F3K9Q` → verás “5 de 5” y el 20 % → **Confirmar validación**.
6. **Cobrar mesa**: el descuento solo se aplica al consumo de Carla.
7. Como **admin**, en *Validaciones* verás quién validó, cuándo y el descuento.

## Desplegar en Cloudflare

```powershell
npx wrangler login
npx wrangler d1 create mama-lucy-db                 # copia el database_id a wrangler.jsonc
npx wrangler kv namespace create SESIONES           # copia el id a wrangler.jsonc
npx wrangler r2 bucket create mama-lucy-fotos
npm run db:remote
npm run fotos:remote
npm run deploy
```

Antes de usarlo con clientes reales:
- Cambia los PIN de prueba desde *Admin → Personal*.
- `MODO_DEMO` no se despliega (vive en `.dev.vars`), así que en producción el código no se muestra:
  configura el envío del código por correo (por ejemplo con Cloudflare Email Service) en `/api/cliente/solicitar-codigo`.
- Opcional: Turnstile en el registro y Durable Objects para avisos por WebSocket en lugar de consultas cada 5 s.

## Estructura

```
src/worker/      API (Hono): index.ts, fidelizacion.ts, lib.ts
src/client/      React: paginas/, componentes.tsx, EscanerQr.tsx
db/              schema.sql y seed.sql de D1
fotos/platos/    fotos de los platos (se suben a R2)
diseno/          pantallas de Stitch (PNG + HTML) y logo
scripts/         subir-fotos.mjs
```

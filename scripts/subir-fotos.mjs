// Sube las fotos de fotos/platos/ al bucket R2 "mama-lucy-fotos".
// Uso: node scripts/subir-fotos.mjs --local   (desarrollo)
//      node scripts/subir-fotos.mjs --remote  (Cloudflare, requiere `wrangler login`)
import { readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const destino = process.argv.includes("--remote") ? "--remote" : "--local";
const raiz = join(import.meta.dirname, "..");
const carpeta = join(raiz, "fotos", "platos");
const tipos = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

for (const archivo of readdirSync(carpeta)) {
  const ext = archivo.split(".").pop().toLowerCase();
  if (!tipos[ext]) continue;
  const clave = `mama-lucy-fotos/platos/${archivo}`;
  console.log(`Subiendo ${clave} (${destino})`);
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["wrangler", "r2", "object", "put", clave, "--file", `fotos/platos/${archivo}`, "--content-type", tipos[ext], destino],
    { stdio: "inherit", shell: process.platform === "win32", cwd: raiz },
  );
}
console.log("Listo.");

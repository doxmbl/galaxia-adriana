// Lo llama el propio servidor cada 5 minutos. Dos fallos seguidos cuentan como caída:
// se enciende la pantalla de mantenimiento y se avisa al dueño. Al volver, se quita y se avisa otra vez.
import { avisar, responder, sql } from "../_comun/base.ts";

Deno.serve(async (req) => {
  const [s] = await sql`select decrypted_secret as clave from vault.decrypted_secrets where name = 'vigia'`;
  if (!s || req.headers.get("x-vigia") !== s.clave) return responder(401, { error: "sesion" });

  let bien = false;
  try {
    const r = await fetch("https://api.eulerstream.com/", { signal: AbortSignal.timeout(12000) });
    await r.body?.cancel();
    bien = r.status < 500;
  } catch { /* sin respuesta */ }

  const [a] = await sql`update privado.aviso set fallos = ${bien ? sql`0` : sql`least(fallos + 1, 100)`} returning fallos, avisado`;
  if (!bien && a.fallos >= 2 && !a.avisado) {
    await sql`update public.servicio set caido = true`;
    await sql`update privado.aviso set avisado = true`;
    await avisar("Lector Live: Euler no responde. Tu grupo ve la pantalla de mantenimiento.");
  } else if (bien && a.avisado) {
    await sql`update public.servicio set caido = false`;
    await sql`update privado.aviso set avisado = false`;
    await avisar("Lector Live: Euler volvió a funcionar.");
  }
  return responder(200, { bien });
});

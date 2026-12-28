// Entrega un pase temporal de Euler Stream a un usuario con acceso vigente.
// El pase solo abre el live pedido, una conexión, y caduca en 10 minutos
// (se comprueba al conectar; la app pide otro cada vez que reconecta).
import { importarEuler, paraWeb, quien, responder, sql } from "../_comun/base.ts";

Deno.serve(paraWeb(async (req) => {
  if (req.method !== "POST") return responder(405, { error: "metodo" });
  const id = await quien(req);
  if (!id) return responder(401, { error: "sesion" });

  let usuario = "";
  try {
    const cuerpo = await req.json();
    usuario = String(cuerpo.usuario ?? "").trim().replace(/^@/, "").toLowerCase();
  } catch { /* se responde abajo */ }
  if (!/^[a-z0-9._]{2,24}$/.test(usuario)) return responder(400, { error: "usuario" });

  const [perfil] = await sql`select estado, puede_chat, euler_id, es_admin,
    acceso_hasta is not null and acceso_hasta < now() as vencido from public.perfiles where id = ${id}`;
  if (!perfil || perfil.estado !== "aprobado") return responder(403, { error: perfil?.estado ?? "pendiente" });
  if (perfil.vencido && !perfil.es_admin) return responder(403, { error: "vencido" });
  if (!perfil.puede_chat) return responder(403, { error: "sin_permiso" });
  const [servicio] = await sql`select mantenimiento from public.servicio`;
  if (servicio?.mantenimiento && !perfil.es_admin) return responder(503, { error: "mantenimiento" });

  await importarEuler();
  // La asignada manda. Sin asignar, la menos usada hoy; si una falla, se prueba la siguiente.
  const cuentas = await sql`
    select c.id, c.cuenta, s.decrypted_secret as clave from privado.cuentas_euler c
    join vault.decrypted_secrets s on s.id = c.secreto
    where c.activa and (${perfil.euler_id}::uuid is null or c.id = ${perfil.euler_id}::uuid
      or not exists (select 1 from privado.cuentas_euler x where x.id = ${perfil.euler_id}::uuid and x.activa))
    order by (select count(*) from privado.pases p where p.euler = c.id and p.creado_en > now() - interval '24 hours'), c.creado_en
    limit 3`;
  if (!cuentas.length) return responder(503, { error: "sin_configurar" });

  for (const c of cuentas) {
    let token = "";
    try {
      const euler = await fetch(`https://api.eulerstream.com/accounts/${encodeURIComponent(c.cuenta)}/jwt/create`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": c.clave },
        body: JSON.stringify({
          metadata: { version: "v2", name: "lector-live", expireAfter: 600 },
          api: { enabled: false },
          websockets: { enabled: true, config: { allowedCreators: [usuario], maxWebSockets: 1 } },
        }),
        signal: AbortSignal.timeout(12000),
      });
      const datos = await euler.json().catch(() => null);
      if (euler.ok && datos?.token) token = datos.token;
      else console.error("Euler rechazó el pase", euler.status, datos?.message);
    } catch (e) { console.error("Euler no respondió", (e as Error).name); }
    await sql`insert into privado.pases (perfil, euler, bien) values (${id}, ${c.id}, ${!!token})`;
    if (token) return responder(200, { pase: token, usuario });
  }
  return responder(502, { error: "euler" });
}));

// Entrega un pase temporal de Euler Stream a un usuario aprobado.
// El pase solo abre el live pedido, una conexión, y caduca en 10 minutos
// (se comprueba al conectar; la app pide otro cada vez que reconecta).

const EULER_API_KEY = Deno.env.get("EULER_API_KEY");
const EULER_ACCOUNT_ID = Deno.env.get("EULER_ACCOUNT_ID");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

const responder = (estado: number, cuerpo: Record<string, unknown>) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { "content-type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method !== "POST") return responder(405, { error: "metodo" });

  const authorization = req.headers.get("authorization") ?? "";
  const apikey = req.headers.get("apikey") ?? "";
  if (!authorization.startsWith("Bearer ") || !apikey) {
    return responder(401, { error: "sesion" });
  }

  let usuario = "";
  try {
    const cuerpo = await req.json();
    usuario = String(cuerpo.usuario ?? "").trim().replace(/^@/, "").toLowerCase();
  } catch { /* se responde abajo */ }
  if (!/^[a-z0-9._]{2,24}$/.test(usuario)) return responder(400, { error: "usuario" });

  // Auth valida la sesión (también detecta usuarios borrados).
  const sesion = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { authorization, apikey } });
  if (!sesion.ok) return responder(401, { error: "sesion" });
  const { id } = await sesion.json();

  // Se lee con el token del propio usuario: RLS limita a su fila.
  const fila = await fetch(
    `${SUPABASE_URL}/rest/v1/perfiles?select=estado,puede_chat&id=eq.${encodeURIComponent(id)}`,
    { headers: { authorization, apikey } },
  );
  if (!fila.ok) return responder(502, { error: "perfil" });
  const [perfil] = await fila.json();
  if (!perfil || perfil.estado !== "aprobado") {
    return responder(403, { error: perfil?.estado ?? "pendiente" });
  }
  if (!perfil.puede_chat) return responder(403, { error: "sin_permiso" });

  if (!EULER_API_KEY || !EULER_ACCOUNT_ID) return responder(503, { error: "sin_configurar" });

  const euler = await fetch(`https://api.eulerstream.com/accounts/${EULER_ACCOUNT_ID}/jwt/create`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": EULER_API_KEY },
    body: JSON.stringify({
      metadata: { version: "v2", name: "lector-live", expireAfter: 600 },
      api: { enabled: false },
      websockets: { enabled: true, config: { allowedCreators: [usuario], maxWebSockets: 1 } },
    }),
  });
  const datos = await euler.json().catch(() => null);
  if (!euler.ok || !datos?.token) {
    console.error("Euler rechazó el pase", euler.status, datos?.message);
    return responder(502, { error: "euler" });
  }
  return responder(200, { pase: datos.token, usuario });
});

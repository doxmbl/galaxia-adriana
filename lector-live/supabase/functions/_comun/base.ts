import postgres from "npm:postgres@3.4.5";

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
export const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });

export const responder = (estado: number, cuerpo: Record<string, unknown>) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { "content-type": "application/json" } });

/** La web llama desde su propia dirección y el navegador pregunta antes. No hay cookies: sin el token de la persona no se consigue nada. */
export const paraWeb = (f: (req: Request) => Promise<Response>) => async (req: Request) => {
  const r = req.method === "OPTIONS" ? new Response(null, { status: 204 }) : await f(req);
  r.headers.set("access-control-allow-origin", "*");
  r.headers.set("access-control-allow-headers", "authorization, apikey, content-type");
  r.headers.set("access-control-allow-methods", "POST, OPTIONS");
  r.headers.set("access-control-max-age", "86400");
  return r;
};

/** Quién llama, según Auth (también detecta usuarios borrados). Nunca se cree lo que diga la app. */
export async function quien(req: Request): Promise<string | null> {
  const authorization = req.headers.get("authorization") ?? "";
  const apikey = req.headers.get("apikey") ?? "";
  if (!authorization.startsWith("Bearer ") || !apikey) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { authorization, apikey } });
  if (!r.ok) { await r.body?.cancel(); return null; }
  return (await r.json()).id ?? null;
}

/** La cuenta de Euler guardada antes de existir el panel entra como la primera de la lista. */
export async function importarEuler() {
  const clave = Deno.env.get("EULER_API_KEY");
  const cuenta = Deno.env.get("EULER_ACCOUNT_ID");
  if (!clave || !cuenta) return;
  await sql.begin(async (t) => {
    await t`select pg_advisory_xact_lock(7311)`;
    const [{ n }] = await t`select count(*)::int as n from privado.cuentas_euler`;
    if (n > 0) return;
    await t`insert into privado.cuentas_euler (nombre, cuenta, secreto) values ('Cuenta 1', ${cuenta}, vault.create_secret(${clave}))`;
  });
}

/** Avisa al dueño por WhatsApp con CallMeBot (gratuito y no oficial). */
export async function avisar(texto: string): Promise<string> {
  const [a] = await sql`select a.telefono, s.decrypted_secret as clave from privado.aviso a
    left join vault.decrypted_secrets s on s.id = a.secreto`;
  if (!a?.telefono || !a.clave) return "Falta poner tu número y la clave de CallMeBot.";
  let r = "";
  try {
    const url = new URL("https://api.callmebot.com/whatsapp.php");
    url.search = new URLSearchParams({ phone: a.telefono, text: texto, apikey: a.clave }).toString();
    const x = await fetch(url, { signal: AbortSignal.timeout(15000) });
    await x.body?.cancel();
    r = x.ok ? "Enviado" : `CallMeBot respondió ${x.status}. Revisa el número y la clave.`;
  } catch { r = "CallMeBot no respondió."; }
  await sql`update privado.aviso set resultado = ${r}`;
  return r;
}

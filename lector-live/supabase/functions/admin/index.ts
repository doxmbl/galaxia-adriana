// Todo lo que hace el panel. La app no puede cambiar nada por su cuenta: aquí se comprueba
// en cada llamada que la sesión es de un administrador vigente.
import { avisar, importarEuler, paraWeb, quien, responder, sql, SUPABASE_URL } from "../_comun/base.ts";

const MAESTRA = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PERMISOS = ["puede_chat", "puede_juego", "puede_ruleta", "puede_alertas", "puede_musica", "puede_cortina", "puede_traduccion"];
const UUID = /^[0-9a-f-]{36}$/i;

class Mal extends Error {}
const pedir = (si: unknown, mensaje: string) => { if (!si) throw new Mal(mensaje); };

async function auth(metodo: string, ruta: string, cuerpo?: unknown) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users${ruta}`, {
    method: metodo, headers: { apikey: MAESTRA, authorization: `Bearer ${MAESTRA}`, "content-type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Mal(j.error_code === "email_exists" ? "Ese correo ya tiene acceso."
      : j.error_code === "weak_password" ? "La clave es muy débil: usa al menos 8 caracteres."
      : j.error_code === "validation_failed" || j.error_code === "email_address_invalid" ? "Ese correo no es válido." : `No se pudo guardar (${r.status}).`);
  }
  return j;
}

/** Solo pasan los campos conocidos, cada uno con su tipo. */
function campos(d: Record<string, unknown>) {
  const c: Record<string, unknown> = {};
  if (typeof d.nombre === "string") c.nombre = d.nombre.trim().slice(0, 40);
  if (d.estado === "aprobado" || d.estado === "bloqueado") c.estado = d.estado;
  for (const p of PERMISOS) if (typeof d[p] === "boolean") c[p] = d[p];
  if ("acceso_hasta" in d) {
    const f = d.acceso_hasta === null ? null : new Date(String(d.acceso_hasta));
    pedir(f === null || !isNaN(f.getTime()), "Esa fecha no es válida.");
    c.acceso_hasta = f;
  }
  if ("euler_id" in d) {
    pedir(d.euler_id === null || UUID.test(String(d.euler_id)), "Esa cuenta de Euler no existe.");
    c.euler_id = d.euler_id;
  }
  return c;
}

const acciones: Record<string, (d: Record<string, unknown>, yo: string) => Promise<Record<string, unknown>>> = {
  async ver() {
    await importarEuler();
    const [personas, eulers, dias, aviso, servicio] = await Promise.all([
      sql`select p.id, p.correo, p.nombre, p.estado, p.es_admin, p.acceso_hasta, p.euler_id, ${sql(PERMISOS.map((x) => `p.${x}`))},
        (select count(*)::int from privado.pases x where x.perfil = p.id and x.creado_en > now() - interval '7 days') as usos,
        (select max(creado_en) from privado.pases x where x.perfil = p.id) as ultimo
        from public.perfiles p order by p.es_admin desc, p.creado_en desc`,
      sql`select c.id, c.nombre, c.activa, right(c.cuenta, 4) as final,
        (select count(*)::int from public.perfiles p where p.euler_id = c.id) as personas,
        (select count(*)::int from privado.pases x where x.euler = c.id and x.creado_en > now() - interval '24 hours') as hoy,
        (select count(*)::int from privado.pases x where x.euler = c.id and not x.bien and x.creado_en > now() - interval '24 hours') as fallos
        from privado.cuentas_euler c order by c.creado_en`,
      sql`select c.id, to_char(d, 'YYYY-MM-DD') as dia, count(x.id)::int as pases
        from privado.cuentas_euler c cross join generate_series(current_date - 6, current_date, interval '1 day') d
        left join privado.pases x on x.euler = c.id and x.creado_en >= d and x.creado_en < d + interval '1 day'
        group by c.id, d order by c.id, d`,
      sql`select telefono, secreto is not null as con_clave, resultado from privado.aviso`,
      sql`select * from public.servicio`,
    ]);
    return { personas, eulers, dias, aviso: aviso[0], servicio: servicio[0] };
  },
  async crear(d) {
    const correo = String(d.correo ?? "").trim().toLowerCase();
    const clave = String(d.clave ?? "");
    pedir(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo), "Ese correo no es válido.");
    pedir(clave.length >= 8, "La clave debe tener al menos 8 caracteres.");
    const c = campos(d);
    const u = await auth("POST", "", { email: correo, password: clave, email_confirm: true });
    await sql`update public.perfiles set ${sql({ ...c, estado: "aprobado" })} where id = ${u.id}`;
    return { id: u.id };
  },
  async editar(d, yo) {
    pedir(UUID.test(String(d.id)), "Esa persona no existe.");
    const c = campos(d);
    if (d.id === yo) { delete c.estado; delete c.acceso_hasta; }
    if (Object.keys(c).length) await sql`update public.perfiles set ${sql(c)} where id = ${String(d.id)}`;
    if (typeof d.clave === "string" && d.clave) {
      pedir(d.clave.length >= 8, "La clave debe tener al menos 8 caracteres.");
      await auth("PUT", `/${d.id}`, { password: d.clave });
      if (d.id !== yo) await sql`delete from auth.sessions where user_id = ${String(d.id)}`;
    }
    if (c.estado === "bloqueado") await sql`delete from auth.sessions where user_id = ${String(d.id)}`;
    return {};
  },
  async borrar(d, yo) {
    pedir(UUID.test(String(d.id)), "Esa persona no existe.");
    pedir(d.id !== yo, "No puedes borrar tu propia cuenta.");
    await auth("DELETE", `/${d.id}`);
    return {};
  },
  /** El correo y la clave del propio administrador. */
  async mi_acceso(d, yo) {
    const c: Record<string, unknown> = {};
    if (d.correo) { c.email = String(d.correo).trim().toLowerCase(); c.email_confirm = true; }
    if (d.clave) { pedir(String(d.clave).length >= 8, "La clave debe tener al menos 8 caracteres."); c.password = d.clave; }
    pedir(Object.keys(c).length, "Escribe un correo o una clave nueva.");
    const u = await auth("PUT", `/${yo}`, c);
    await sql`update public.perfiles set correo = ${u.email} where id = ${yo}`;
    return { correo: u.email };
  },
  async euler_guardar(d) {
    const nombre = String(d.nombre ?? "").trim().slice(0, 40);
    if (d.id) {
      pedir(UUID.test(String(d.id)), "Esa cuenta no existe.");
      if (nombre) await sql`update privado.cuentas_euler set nombre = ${nombre} where id = ${String(d.id)}`;
      if (typeof d.activa === "boolean") await sql`update privado.cuentas_euler set activa = ${d.activa} where id = ${String(d.id)}`;
      return {};
    }
    const cuenta = String(d.cuenta ?? "").trim();
    const clave = String(d.clave ?? "").trim();
    pedir(nombre && cuenta && clave, "Faltan el nombre, el número de cuenta o la clave.");
    pedir(/^[\w-]{1,80}$/.test(cuenta), "El número de cuenta no es válido.");
    // Se prueba antes de guardarla: una clave mal copiada dejaría a gente sin chat.
    const r = await fetch(`https://api.eulerstream.com/accounts/${cuenta}/jwt/create`, {
      method: "POST", headers: { "content-type": "application/json", "x-api-key": clave }, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ metadata: { version: "v2", name: "prueba", expireAfter: 60 }, api: { enabled: false }, websockets: { enabled: true, config: { allowedCreators: ["tiktok"], maxWebSockets: 1 } } }),
    }).catch(() => null);
    await r?.body?.cancel();
    pedir(r?.ok, "Euler no aceptó esa cuenta. Revisa el número y la clave.");
    await importarEuler();
    await sql`insert into privado.cuentas_euler (nombre, cuenta, secreto) values (${nombre}, ${cuenta}, vault.create_secret(${clave}))`;
    return {};
  },
  async euler_borrar(d) {
    pedir(UUID.test(String(d.id)), "Esa cuenta no existe.");
    const [{ n }] = await sql`select count(*)::int as n from privado.cuentas_euler`;
    pedir(n > 1, "Es tu única cuenta de Euler. Añade otra antes de borrarla.");
    const [c] = await sql`delete from privado.cuentas_euler where id = ${String(d.id)} returning secreto`;
    if (c) await sql`delete from vault.secrets where id = ${c.secreto}`;
    return {};
  },
  async mantenimiento(d) {
    await sql`update public.servicio set mantenimiento = ${d.si === true}, mensaje = ${String(d.mensaje ?? "").trim().slice(0, 200)}`;
    return {};
  },
  async aviso(d) {
    const telefono = String(d.telefono ?? "").replace(/[^\d+]/g, "");
    pedir(!telefono || /^\+?\d{8,15}$/.test(telefono), "Escribe el número con el código de tu país.");
    await sql`update privado.aviso set telefono = ${telefono}`;
    if (d.clave) {
      const [a] = await sql`select secreto from privado.aviso`;
      if (a.secreto) await sql`select vault.update_secret(${a.secreto}, ${String(d.clave).trim()})`;
      else await sql`update privado.aviso set secreto = vault.create_secret(${String(d.clave).trim()})`;
    }
    return { resultado: await avisar("DoxeoMbl: así te llegarán los avisos.") };
  },
  /** Reparte los ajustes del administrador a una persona o a todas. */
  async repartir(d) {
    pedir(d.config && typeof d.config === "object" && JSON.stringify(d.config).length < 20000, "Esa configuración no es válida.");
    const ids = Array.isArray(d.ids) ? d.ids.map(String).filter((x) => UUID.test(x)) : null;
    const r = await sql`update public.perfiles set config = ${sql.json(d.config as never)}, config_version = config_version + 1
      where not es_admin ${ids ? sql`and id = any(${ids}::uuid[])` : sql``} returning id`;
    return { cuantas: r.length };
  },
};

Deno.serve(paraWeb(async (req) => {
  if (req.method !== "POST") return responder(405, { error: "metodo" });
  const yo = await quien(req);
  if (!yo) return responder(401, { error: "sesion" });
  const [p] = await sql`select es_admin and estado = 'aprobado' as si from public.perfiles where id = ${yo}`;
  if (!p?.si) return responder(403, { error: "no_admin" });
  try {
    const d = await req.json();
    const f = Object.hasOwn(acciones, d.accion) ? acciones[d.accion] : null;
    if (!f) return responder(400, { error: "accion" });
    return responder(200, await f(d, yo));
  } catch (e) {
    if (e instanceof Mal) return responder(422, { error: "mal", mensaje: e.message });
    console.error("admin", (e as Error).message);
    return responder(500, { error: "servidor" });
  }
}));

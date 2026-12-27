-- Panel de administrador: permisos, tiempo de acceso, varias cuentas de Euler y estado del servicio.
-- Los usuarios siguen pudiendo solo LEER su fila. Todo cambio pasa por la función «admin»,
-- que comprueba en el servidor que quien llama es administrador.
alter table public.perfiles
  add column es_admin boolean not null default false,
  add column nombre text not null default '',
  add column acceso_hasta timestamptz,
  add column euler_id uuid,
  add column puede_musica boolean not null default true,
  add column puede_cortina boolean not null default true,
  -- Ajustes que el administrador reparte; la app los aplica una vez por cada versión.
  add column config jsonb,
  add column config_version integer not null default 0;
alter table public.perfiles alter column puede_juego set default true, alter column puede_ruleta set default true;

create table privado.cuentas_euler (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  cuenta text not null,
  secreto uuid not null, -- la clave vive cifrada en vault
  activa boolean not null default true,
  creado_en timestamptz not null default now()
);
alter table public.perfiles add constraint perfiles_euler foreign key (euler_id)
  references privado.cuentas_euler (id) on delete set null;
create index perfiles_euler_id on public.perfiles (euler_id);

create table privado.pases (
  id bigint generated always as identity primary key,
  perfil uuid references public.perfiles (id) on delete set null,
  euler uuid references privado.cuentas_euler (id) on delete set null,
  bien boolean not null,
  creado_en timestamptz not null default now()
);
create index pases_euler_fecha on privado.pases (euler, creado_en);
create index pases_perfil_fecha on privado.pases (perfil, creado_en);

create table privado.aviso (
  uno boolean primary key default true check (uno),
  telefono text not null default '',
  secreto uuid,
  fallos integer not null default 0,
  avisado boolean not null default false,
  resultado text not null default ''
);
insert into privado.aviso default values;

-- Lo único que puede leer cualquiera: si hay mantenimiento y cuál es la última versión.
create table public.servicio (
  uno boolean primary key default true check (uno),
  mantenimiento boolean not null default false,
  mensaje text not null default '',
  caido boolean not null default false,
  version integer not null default 0,
  version_minima integer not null default 0,
  version_nombre text not null default '',
  version_notas text not null default '',
  version_url text not null default '',
  version_sha256 text not null default ''
);
insert into public.servicio default values;
alter table public.servicio enable row level security;
revoke all on public.servicio from anon, authenticated;
grant select on public.servicio to anon, authenticated;
create policy "todos leen el estado del servicio" on public.servicio for select to anon, authenticated using (true);

alter table privado.cuentas_euler enable row level security;
alter table privado.pases enable row level security;
alter table privado.aviso enable row level security;
revoke all on all tables in schema privado from public, anon, authenticated;

-- El vigía mira cada 5 minutos si Euler responde.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'vigia');
select cron.schedule('vigia', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://mqkhkywzedvcnlgbdlou.supabase.co/functions/v1/vigia',
    headers := jsonb_build_object('content-type', 'application/json', 'x-vigia',
      (select decrypted_secret from vault.decrypted_secrets where name = 'vigia')),
    body := '{}'::jsonb, timeout_milliseconds := 25000)
$$);
select cron.schedule('limpiar-pases', '17 4 * * *', $$delete from privado.pases where creado_en < now() - interval '60 days'$$);

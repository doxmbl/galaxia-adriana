-- Perfil y permisos de cada usuario. Solo el dueño del proyecto (panel de
-- Supabase) puede aprobar o bloquear: los usuarios solo pueden leer su fila.
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  correo text not null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'aprobado', 'bloqueado')),
  puede_chat boolean not null default true,
  puede_traduccion boolean not null default true,
  puede_alertas boolean not null default true,
  puede_juego boolean not null default false,
  puede_ruleta boolean not null default false,
  creado_en timestamptz not null default now()
);

alter table public.perfiles enable row level security;

revoke all on public.perfiles from anon, authenticated;
grant select on public.perfiles to authenticated;

create policy "cada usuario lee su perfil" on public.perfiles
  for select to authenticated
  using ((select auth.uid()) = id);

-- La función del alta vive fuera de los esquemas expuestos por la API.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create function privado.crear_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, correo) values (new.id, coalesce(new.email, ''));
  return new;
end;
$$;
revoke all on function privado.crear_perfil() from public, anon, authenticated;

create trigger al_crear_usuario after insert on auth.users
  for each row execute function privado.crear_perfil();

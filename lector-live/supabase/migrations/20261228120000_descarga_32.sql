-- La descarga para teléfonos de 32 bits es otro archivo, con su propia huella.
alter table public.servicio add column version_sha256_32 text not null default '';

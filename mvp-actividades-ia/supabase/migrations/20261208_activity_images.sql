-- Ficha de cada imagen de una actividad. El archivo vive en Supabase Storage (bucket privado), nunca en la base.
-- Sin llaves foráneas a propósito: si se borra una actividad o un curso, la ficha sobrevive hasta que el backend
-- borre el archivo con la API de Storage (borrar solo la fila dejaría el archivo ocupando espacio para siempre).
create table if not exists public.activity_images (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  course_id uuid not null,
  activity_id uuid not null,
  storage_path text not null unique,
  content_type text not null check (content_type in ('image/png', 'image/jpeg')),
  width integer not null,
  height integer not null,
  size_bytes integer not null,
  sha256 text not null,
  origin text not null default 'docente' check (origin in ('docente', 'ia')),
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_images_owner_activity on public.activity_images (owner, activity_id);

alter table public.activity_images enable row level security;

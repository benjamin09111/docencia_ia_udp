-- Logos propios de cada docente (el archivo vive en el bucket privado) y cuál usa en sus documentos.
create table if not exists public.teacher_logos (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  name text not null,
  storage_path text not null unique,
  content_type text not null check (content_type in ('image/png', 'image/jpeg')),
  sha256 text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_teacher_logos_owner on public.teacher_logos (owner);

-- logo_id: identificador de un logo de la plataforma (p. ej. «udp») o de teacher_logos.
create table if not exists public.teacher_settings (
  owner text primary key,
  logo_id text not null,
  updated_at timestamptz not null default now()
);

alter table public.teacher_logos enable row level security;
alter table public.teacher_settings enable row level security;

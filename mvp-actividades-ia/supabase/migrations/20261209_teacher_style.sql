-- «Mi agente»: guía de estilo de cada docente. Solo se guardan las reglas; los archivos subidos no se conservan.
create table if not exists public.teacher_style (
  owner text primary key,
  rules jsonb not null default '[]'::jsonb,
  enabled boolean not null default true,
  sources jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.teacher_style enable row level security;

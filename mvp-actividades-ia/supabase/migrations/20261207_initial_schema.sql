create extension if not exists pgcrypto;

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  name text not null,
  code text,
  description text,
  source_name text not null,
  extracted_summary text not null default '',
  preview text not null default '',
  contents jsonb not null default '[]'::jsonb,
  evaluations jsonb not null default '[]'::jsonb,
  grade_calculation text,
  bibliography jsonb not null default '[]'::jsonb,
  parser_version integer not null default 4,
  created_at timestamptz not null default now()
);

comment on table public.courses is 'Cursos ingeridos por el backend; los campos variables se conservan en jsonb.';
comment on column public.courses.contents is 'Unidades/contenidos extraídos del programa del curso.';

create index if not exists idx_courses_owner_created on public.courses (owner, created_at desc);

create table if not exists public.course_documents (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  name text not null,
  content_type text not null,
  storage_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  params jsonb not null default '{}'::jsonb,
  document jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.activities.params is 'Parámetros validados del wizard, incluyendo configuración de creación detallada.';
comment on column public.activities.document is 'Documento completo generado y editado, conservado como jsonb.';

create index if not exists idx_activities_owner_course_created
  on public.activities (owner, course_id, created_at desc);

create table if not exists public.ai_usage (
  owner text not null,
  usage_day date not null default current_date,
  runs integer not null default 0,
  primary key (owner, usage_day)
);

alter table public.courses enable row level security;
alter table public.course_documents enable row level security;
alter table public.activities enable row level security;
alter table public.ai_usage enable row level security;

-- El backend usa la conexión de servidor; no se expone la service role al navegador.
-- Añadir políticas RLS específicas cuando la autenticación de Supabase reemplace
-- la sesión MVP basada en usuario.

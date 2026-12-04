-- Base aislada del cronograma. Las rutas de servidor usan service_role.

CREATE TABLE IF NOT EXISTS public.calendario_eventos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    periodo TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN (
        'inicio_clases', 'fin_clases', 'feriado', 'receso', 'suspension',
        'semana_solemnes', 'solemne', 'examenes', 'hito'
    )),
    desde DATE NOT NULL,
    hasta DATE NOT NULL,
    hora_desde TIME NULL,
    jornada TEXT NOT NULL CHECK (jornada IN ('diurna', 'vespertina', 'todas')),
    titulo TEXT NOT NULL,
    aproximada BOOLEAN NOT NULL DEFAULT FALSE,
    codigo_asignatura TEXT NULL,
    fuente TEXT NOT NULL CHECK (fuente IN (
        'calendario_udp', 'feriados_oficiales', 'pdf_solemnes', 'manual'
    )),
    CONSTRAINT chk_calendario_eventos_rango CHECK (desde <= hasta)
);
CREATE INDEX IF NOT EXISTS idx_calendario_eventos_periodo ON public.calendario_eventos(periodo);
CREATE INDEX IF NOT EXISTS idx_calendario_eventos_asignatura_periodo
    ON public.calendario_eventos(codigo_asignatura, periodo);

CREATE TABLE IF NOT EXISTS public.programa_contenidos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seccion TEXT NOT NULL,
    orden INTEGER NOT NULL CHECK (orden >= 0),
    unidad TEXT NOT NULL,
    tema TEXT NOT NULL,
    sesiones_estimadas INTEGER NOT NULL CHECK (sesiones_estimadas >= 1),
    CONSTRAINT uq_programa_contenidos_seccion_orden UNIQUE (seccion, orden)
);
CREATE INDEX IF NOT EXISTS idx_programa_contenidos_seccion ON public.programa_contenidos(seccion, orden);

CREATE TABLE IF NOT EXISTS public.cronogramas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seccion TEXT NOT NULL,
    periodo TEXT NOT NULL,
    version INTEGER NOT NULL CHECK (version >= 1),
    generado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by TEXT NULL,
    CONSTRAINT uq_cronogramas_seccion_periodo_version UNIQUE (seccion, periodo, version)
);
CREATE INDEX IF NOT EXISTS idx_cronogramas_seccion_periodo
    ON public.cronogramas(seccion, periodo);

CREATE TABLE IF NOT EXISTS public.cronograma_semanas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cronograma_id UUID NOT NULL REFERENCES public.cronogramas(id) ON DELETE CASCADE,
    semana INTEGER NOT NULL CHECK (semana >= 1),
    lunes DATE NOT NULL,
    ayudantia TEXT NOT NULL DEFAULT '',
    eval_individuales TEXT NOT NULL DEFAULT '',
    eval_grupales TEXT NOT NULL DEFAULT '',
    laboratorios TEXT NOT NULL DEFAULT '',
    observaciones TEXT NOT NULL DEFAULT '',
    especial JSONB NULL,
    campos_editados TEXT[] NOT NULL DEFAULT '{}',
    CONSTRAINT uq_cronograma_semanas_cronograma_semana UNIQUE (cronograma_id, semana),
    CONSTRAINT chk_cronograma_semanas_especial CHECK (
        especial IS NULL OR jsonb_typeof(especial) = 'object'
    )
);
CREATE INDEX IF NOT EXISTS idx_cronograma_semanas_cronograma
    ON public.cronograma_semanas(cronograma_id, lunes);

CREATE TABLE IF NOT EXISTS public.cronograma_sesiones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    semana_id UUID NOT NULL REFERENCES public.cronograma_semanas(id) ON DELETE CASCADE,
    fecha DATE NOT NULL,
    bloque JSONB NOT NULL CHECK (jsonb_typeof(bloque) = 'object'),
    contenido TEXT NOT NULL DEFAULT '',
    contenido_orden INTEGER NULL,
    estado TEXT NOT NULL CHECK (estado IN ('programada', 'cancelada', 'sin_clases')),
    motivo TEXT NULL,
    editado_manual BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_cronograma_sesiones_semana_fecha
    ON public.cronograma_sesiones(semana_id, fecha);

CREATE TABLE IF NOT EXISTS public.solemnes_publicaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    archivo TEXT NOT NULL,
    fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    quien TEXT NOT NULL,
    filas_aplicadas INTEGER NOT NULL DEFAULT 0 CHECK (filas_aplicadas >= 0)
);

ALTER TABLE public.calendario_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programa_contenidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cronogramas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cronograma_semanas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cronograma_sesiones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solemnes_publicaciones ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.calendario_eventos, public.programa_contenidos,
    public.cronogramas, public.cronograma_semanas, public.cronograma_sesiones,
    public.solemnes_publicaciones FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendario_eventos, public.programa_contenidos,
    public.cronogramas, public.cronograma_semanas, public.cronograma_sesiones,
    public.solemnes_publicaciones TO service_role;

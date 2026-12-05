BEGIN;

SET LOCAL lock_timeout = '5s';

-- Usuarios autorizados para probar Gemini.

CREATE TABLE public.pipo_gemini_testers (
    user_id uuid PRIMARY KEY
        REFERENCES auth.users(id)
        ON DELETE CASCADE
);

-- Contador global compartido entre instancias.

CREATE TABLE public.pipo_gemini_quota (
    singleton boolean PRIMARY KEY DEFAULT true
        CHECK (singleton IS TRUE),

    solicitudes timestamptz[] NOT NULL
        DEFAULT '{}'::timestamptz[],

    CONSTRAINT pipo_gemini_quota_maximo_v5
        CHECK (cardinality(solicitudes) <= 10)
);

INSERT INTO public.pipo_gemini_quota (singleton)
VALUES (true);

ALTER TABLE public.pipo_gemini_testers
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pipo_gemini_quota
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE
    public.pipo_gemini_testers,
    public.pipo_gemini_quota
FROM PUBLIC, anon, authenticated, service_role;


CREATE FUNCTION public.pipo_consultar_cuota_gemini_v5()

RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'pg_temp'

AS $function$

DECLARE

    u uuid := auth.uid();

    instante timestamptz;

    historial timestamptz[];

BEGIN

    IF u IS NULL THEN
        RAISE EXCEPTION USING
            ERRCODE = '42501',
            MESSAGE = 'Usuario no autenticado';
    END IF;

    -- Solo usuarios autorizados administrativamente.

    IF NOT EXISTS (
        SELECT 1
        FROM public.pipo_gemini_testers
        WHERE user_id = u
    ) THEN
        RETURN false;
    END IF;

    -- Bloqueo global para todas las instancias.

    SELECT q.solicitudes

    INTO historial

    FROM public.pipo_gemini_quota q

    WHERE q.singleton IS TRUE

    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Control de Gemini no disponible';
    END IF;

    instante := clock_timestamp();

    -- Ventana deslizante de 24 horas.

    SELECT coalesce(
        array_agg(s.fecha ORDER BY s.fecha),
        '{}'::timestamptz[]
    )

    INTO historial

    FROM unnest(historial) AS s(fecha)

    WHERE s.fecha >
        instante - interval '24 hours';

    -- Maximo de 10 solicitudes cada 24 horas.

    IF cardinality(historial) >= 10 THEN
        RETURN false;
    END IF;

    -- Maximo de una solicitud cada 60 segundos.

    IF EXISTS (
        SELECT 1
        FROM unnest(historial) AS s(fecha)
        WHERE s.fecha >
            instante - interval '60 seconds'
    ) THEN
        RETURN false;
    END IF;

    -- Reservar cuota antes de contactar con Gemini.

    UPDATE public.pipo_gemini_quota

    SET solicitudes = array_append(
        historial,
        instante
    )

    WHERE singleton IS TRUE;

    RETURN true;

END;

$function$;


REVOKE ALL PRIVILEGES

ON FUNCTION
    public.pipo_consultar_cuota_gemini_v5()

FROM PUBLIC, anon, authenticated, service_role;


GRANT EXECUTE

ON FUNCTION
    public.pipo_consultar_cuota_gemini_v5()

TO authenticated;


NOTIFY pgrst, 'reload schema';

COMMIT;
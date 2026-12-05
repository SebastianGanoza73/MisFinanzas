BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE public.pipo_rate_limits (
    user_id uuid PRIMARY KEY
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    solicitudes timestamptz[] NOT NULL
        DEFAULT '{}'::timestamptz[],

    CONSTRAINT pipo_rate_limits_maximo_v5
        CHECK (cardinality(solicitudes) <= 12)
);

ALTER TABLE public.pipo_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.pipo_rate_limits
FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.pipo_consultar_cuota_v5()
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
            MESSAGE = 'Inicia sesión para usar PIPO';
    END IF;

    INSERT INTO public.pipo_rate_limits (user_id)
    VALUES (u)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT r.solicitudes
    INTO historial
    FROM public.pipo_rate_limits r
    WHERE r.user_id = u
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'No se pudo consultar la cuota';
    END IF;

    instante := clock_timestamp();

    SELECT coalesce(
        array_agg(s.fecha ORDER BY s.fecha),
        '{}'::timestamptz[]
    )
    INTO historial
    FROM unnest(historial) AS s(fecha)
    WHERE s.fecha > instante - interval '60 seconds';

    IF cardinality(historial) >= 12 THEN
        RETURN false;
    END IF;

    UPDATE public.pipo_rate_limits
    SET solicitudes = array_append(historial, instante)
    WHERE user_id = u;

    RETURN true;

END;
$function$;

REVOKE ALL PRIVILEGES
ON FUNCTION public.pipo_consultar_cuota_v5()
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.pipo_consultar_cuota_v5()
TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
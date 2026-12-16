ALTER TABLE public.sessions DROP CONSTRAINT sessions_role_check,
 ADD CONSTRAINT sessions_role_check CHECK (role IN ('mozo','cocinero','dueno','menus'));

CREATE TABLE public.menu_dishes (
 id uuid PRIMARY KEY, service_day date NOT NULL, name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
 cents integer NOT NULL CHECK (cents BETWEEN 1 AND 1000000), available boolean NOT NULL DEFAULT true,
 revision integer NOT NULL DEFAULT 1
);
CREATE INDEX menu_dishes_day ON public.menu_dishes (service_day);
CREATE TABLE public.menu_sales (
 request_id uuid PRIMARY KEY, service_day date NOT NULL, dish_id uuid NOT NULL REFERENCES public.menu_dishes(id),
 name text NOT NULL, unit_cents integer NOT NULL, qty integer NOT NULL CHECK (qty BETWEEN 1 AND 99),
 sold_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX menu_sales_day ON public.menu_sales (service_day, sold_at);
ALTER TABLE public.menu_dishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_sales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.menu_sales, public.menu_dishes FROM public, anon, authenticated;
GRANT SELECT,INSERT,UPDATE ON public.menu_dishes TO service_role;
GRANT SELECT,INSERT ON public.menu_sales TO service_role;

CREATE FUNCTION public.puerking_sell(p_request uuid,p_dish uuid,p_revision integer,p_qty integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE dish public.menu_dishes; existing public.menu_sales;
BEGIN
 SELECT * INTO existing FROM public.menu_sales WHERE request_id=p_request;
 IF FOUND THEN RETURN existing.dish_id=p_dish AND existing.qty=p_qty; END IF;
 SELECT * INTO dish FROM public.menu_dishes WHERE id=p_dish FOR SHARE;
 IF NOT FOUND OR NOT dish.available OR dish.revision<>p_revision OR
    dish.service_day<>(now() AT TIME ZONE 'America/Lima')::date THEN RETURN false; END IF;
 INSERT INTO public.menu_sales(request_id,service_day,dish_id,name,unit_cents,qty)
 VALUES(p_request,dish.service_day,dish.id,dish.name,dish.cents,p_qty)
 ON CONFLICT (request_id) DO NOTHING;
 SELECT * INTO existing FROM public.menu_sales WHERE request_id=p_request;
 RETURN existing.dish_id=p_dish AND existing.qty=p_qty;
END; $$;

CREATE FUNCTION public.puerking_day(p_day date) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH sales AS (SELECT * FROM public.menu_sales WHERE service_day=p_day),
 grouped AS (SELECT name,unit_cents,sum(qty) AS qty,sum(qty::bigint*unit_cents) AS total FROM sales GROUP BY name,unit_cents)
 SELECT jsonb_build_object(
 'dishes',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.cents,d.name) FROM public.menu_dishes d WHERE d.service_day=p_day),'[]'::jsonb),
 'qty',coalesce((SELECT sum(qty) FROM grouped),0),
 'total',coalesce((SELECT sum(total) FROM grouped),0),
 'groups',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.name,g.unit_cents) FROM grouped g),'[]'::jsonb),
 'sales',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY sold_at DESC) FROM (SELECT name,unit_cents,qty,sold_at FROM sales ORDER BY sold_at DESC LIMIT 50) s),'[]'::jsonb)
 ); $$;
REVOKE ALL ON FUNCTION public.puerking_sell(uuid,uuid,integer,integer),public.puerking_day(date) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.puerking_sell(uuid,uuid,integer,integer),public.puerking_day(date) TO service_role;

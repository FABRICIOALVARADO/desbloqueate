DELETE FROM public.sessions WHERE role='dueno';
DELETE FROM public.staff_accounts WHERE role='dueno';
ALTER TABLE public.sessions DROP CONSTRAINT sessions_role_check,
 ADD CONSTRAINT sessions_role_check CHECK (role IN ('mozo','cocinero','menus'));
ALTER TABLE public.staff_accounts ADD CONSTRAINT puerking_active_role CHECK (role IN ('mozo','cocinero','menus'));

CREATE INDEX puerking_order_delivery_time ON public.orders(updated) WHERE status='Entregado';

CREATE FUNCTION public.puerking_calendar(p_start date,p_scope text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH bounds AS (SELECT date_trunc('month',p_start)::date AS first_day,
  (date_trunc('month',p_start)+interval '1 month')::date AS next_month),
 events AS (
 SELECT (o.updated AT TIME ZONE 'America/Lima')::date AS day,o.total::bigint AS cents FROM public.orders o,bounds b
 WHERE p_scope IN ('todo','salon') AND o.status='Entregado'
 AND o.updated >= (b.first_day::timestamp AT TIME ZONE 'America/Lima')
 AND o.updated < (b.next_month::timestamp AT TIME ZONE 'America/Lima')
 UNION ALL
 SELECT s.service_day,s.unit_cents::bigint*s.qty FROM public.menu_sales s,bounds b
 WHERE p_scope IN ('todo','menus') AND s.service_day>=b.first_day AND s.service_day<b.next_month
 ), totals AS (SELECT day,count(*) AS count,sum(cents) AS cents FROM events GROUP BY day)
 SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY day),'[]'::jsonb) FROM totals t;
$$;

CREATE FUNCTION public.puerking_sales_report(p_day date,p_scope text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 WITH events AS (
 SELECT o.updated AS time,'Salón'::text AS source,'Comanda #'||o.id||' · '||o.place AS label,
 o.total::bigint AS cents,o.lines::jsonb AS items FROM public.orders o
 WHERE p_scope IN ('todo','salon') AND o.status='Entregado' AND o.updated >= (p_day::timestamp AT TIME ZONE 'America/Lima')
 AND o.updated < ((p_day+1)::timestamp AT TIME ZONE 'America/Lima')
 UNION ALL
 SELECT s.sold_at,'Menús','Venta de menú',s.unit_cents::bigint*s.qty,
 jsonb_build_array(jsonb_build_object('name',s.name,'qty',s.qty,'cents',s.unit_cents,'variant',''))
 FROM public.menu_sales s WHERE p_scope IN ('todo','menus') AND s.service_day=p_day
 )
 SELECT jsonb_build_object('date',p_day,'scope',p_scope,'count',count(*),'total',coalesce(sum(cents),0),
 'salon',coalesce(sum(cents) FILTER (WHERE source='Salón'),0),'menus',coalesce(sum(cents) FILTER (WHERE source='Menús'),0),
 'entries',coalesce(jsonb_agg(to_jsonb(e) ORDER BY time,label),'[]'::jsonb)) FROM events e;
$$;
REVOKE ALL ON FUNCTION public.puerking_calendar(date,text),public.puerking_sales_report(date,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.puerking_calendar(date,text),public.puerking_sales_report(date,text) TO service_role;

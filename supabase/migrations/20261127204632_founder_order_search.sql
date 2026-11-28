CREATE FUNCTION public.search_founder_orders(
  p_query text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_from_date date DEFAULT NULL,
  p_to_date date DEFAULT NULL,
  p_offset integer DEFAULT 0,
  p_limit integer DEFAULT 25
)
RETURNS SETOF public.orders
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT o.*
  FROM public.orders AS o
  LEFT JOIN public.profiles AS p ON p.id = o.customer_id
  WHERE sixora_private.is_founder()
    AND (p_status IS NULL OR o.status = p_status)
    AND (p_from_date IS NULL OR o.created_at >= p_from_date::timestamptz)
    AND (p_to_date IS NULL OR o.created_at < (p_to_date + 1)::timestamptz)
    AND (
      NULLIF(BTRIM(p_query), '') IS NULL
      OR o.order_number ILIKE '%' || BTRIM(p_query) || '%'
      OR o.title ILIKE '%' || BTRIM(p_query) || '%'
      OR o.service_category ILIKE '%' || BTRIM(p_query) || '%'
      OR p.full_name ILIKE '%' || BTRIM(p_query) || '%'
      OR p.email ILIKE '%' || BTRIM(p_query) || '%'
    )
  ORDER BY o.created_at DESC, o.id DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 25), 1), 50)
  OFFSET LEAST(GREATEST(COALESCE(p_offset, 0), 0), 100000);
$function$;

REVOKE ALL ON FUNCTION public.search_founder_orders(text, text, date, date, integer, integer)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_founder_orders(text, text, date, date, integer, integer)
TO authenticated;

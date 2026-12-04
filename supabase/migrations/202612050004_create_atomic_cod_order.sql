CREATE OR REPLACE FUNCTION public.create_cod_order(p_order jsonb, p_items jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_order_id uuid;
  v_item_count integer;
  v_items_subtotal numeric;
  v_item record;
BEGIN
  IF p_order IS NULL OR jsonb_typeof(p_order) <> 'object'
     OR p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'Invalid COD order payload' USING ERRCODE = '22023';
  END IF;
  v_item_count := jsonb_array_length(p_items);
  IF v_item_count < 1 OR v_item_count > 50 THEN
    RAISE EXCEPTION 'Order must contain between 1 and 50 items' USING ERRCODE = '22023';
  END IF;
  IF nullif(p_order->>'order_number', '') IS NULL
     OR nullif(p_order->>'customer_name', '') IS NULL
     OR nullif(p_order->>'phone', '') IS NULL
     OR nullif(p_order->>'email', '') IS NULL
     OR nullif(p_order->>'delivery_address', '') IS NULL
     OR jsonb_typeof(p_order->'address_snapshot') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Required COD order fields are missing' USING ERRCODE = '22023';
  END IF;
  IF p_order->>'subtotal' IS NULL
     OR p_order->>'discount' IS NULL
     OR p_order->>'shipping' IS NULL
     OR p_order->>'total' IS NULL
     OR (p_order->>'subtotal')::numeric < 0
     OR (p_order->>'discount')::numeric < 0
     OR (p_order->>'discount')::numeric > (p_order->>'subtotal')::numeric
     OR (p_order->>'shipping')::numeric < 0
     OR (p_order->>'total')::numeric <= 0
     OR round((p_order->>'subtotal')::numeric - (p_order->>'discount')::numeric + (p_order->>'shipping')::numeric, 2)
        <> round((p_order->>'total')::numeric, 2) THEN
    RAISE EXCEPTION 'Invalid COD order totals' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_items) AS i(product_id uuid, product_name text, price numeric, quantity integer, line_total numeric)
    WHERE i.product_id IS NULL OR nullif(trim(i.product_name), '') IS NULL
       OR i.price IS NULL OR i.price < 0 OR i.quantity IS NULL OR i.quantity < 1 OR i.quantity > 100
       OR i.line_total IS NULL OR round(i.line_total, 2) <> round(i.price * i.quantity, 2)
  ) THEN
    RAISE EXCEPTION 'Invalid COD order item data' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(sum(i.line_total), 0) INTO v_items_subtotal
  FROM jsonb_to_recordset(p_items) AS i(product_id uuid, product_name text, price numeric, quantity integer, line_total numeric);
  IF round(v_items_subtotal, 2) <> round((p_order->>'subtotal')::numeric, 2) THEN
    RAISE EXCEPTION 'COD order items do not match subtotal' USING ERRCODE = '23514';
  END IF;
  FOR v_item IN
    SELECT * FROM jsonb_to_recordset(p_items) AS i(product_id uuid, product_name text, price numeric, quantity integer, line_total numeric)
  LOOP
    UPDATE public.products SET stock = stock - v_item.quantity
     WHERE id = v_item.product_id AND active = true AND stock >= v_item.quantity;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_item.product_name USING ERRCODE = '23514';
    END IF;
  END LOOP;
  INSERT INTO public.orders (
    order_number, customer_name, phone, email, delivery_address, address_snapshot,
    subtotal, discount, shipping, total, status, payment_status
  ) VALUES (
    p_order->>'order_number', p_order->>'customer_name', p_order->>'phone',
    p_order->>'email', p_order->>'delivery_address', p_order->'address_snapshot',
    (p_order->>'subtotal')::numeric, (p_order->>'discount')::numeric,
    (p_order->>'shipping')::numeric, (p_order->>'total')::numeric, 'Confirmed', 'Pending'
  ) RETURNING id INTO v_order_id;
  INSERT INTO public.order_items (order_id, product_id, product_name, price, quantity, line_total)
  SELECT v_order_id, i.product_id, i.product_name, i.price, i.quantity, i.line_total
  FROM jsonb_to_recordset(p_items) AS i(product_id uuid, product_name text, price numeric, quantity integer, line_total numeric);
  RETURN v_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_cod_order(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_cod_order(jsonb, jsonb) TO service_role;
NOTIFY pgrst, 'reload schema';

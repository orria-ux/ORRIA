-- Allow authenticated storefront customers to manage only their own profile/address
-- and read their own orders. Existing admin policies remain in place.
CREATE UNIQUE INDEX IF NOT EXISTS customers_auth_user_id_uidx
  ON public.customers (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS orders_email_created_at_idx
  ON public.orders (lower(email), created_at DESC);

DROP POLICY IF EXISTS "customers read own profile" ON public.customers;
CREATE POLICY "customers read own profile"
  ON public.customers FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "customers insert own profile" ON public.customers;
CREATE POLICY "customers insert own profile"
  ON public.customers FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "customers update own profile" ON public.customers;
CREATE POLICY "customers update own profile"
  ON public.customers FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "customers manage own addresses" ON public.addresses;
CREATE POLICY "customers manage own addresses"
  ON public.addresses FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = addresses.customer_id AND c.auth_user_id = auth.uid()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = addresses.customer_id AND c.auth_user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "customers read own orders" ON public.orders;
CREATE POLICY "customers read own orders"
  ON public.orders FOR SELECT TO authenticated
  USING (lower(coalesce(email, '')) = lower(coalesce(auth.jwt() ->> 'email', '')));

DROP POLICY IF EXISTS "customers read own order items" ON public.order_items;
CREATE POLICY "customers read own order items"
  ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_items.order_id
      AND lower(coalesce(o.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  ));

DROP POLICY IF EXISTS "customers read own payments" ON public.payments;
CREATE POLICY "customers read own payments"
  ON public.payments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = payments.order_id
      AND lower(coalesce(o.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  ));

DROP POLICY IF EXISTS "customers read own shipping" ON public.shipping;
CREATE POLICY "customers read own shipping"
  ON public.shipping FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = shipping.order_id
      AND lower(coalesce(o.email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  ));

GRANT SELECT, INSERT, UPDATE ON public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.addresses TO authenticated;
GRANT SELECT ON public.orders, public.order_items, public.payments, public.shipping TO authenticated;

NOTIFY pgrst, 'reload schema';

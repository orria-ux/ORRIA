DROP INDEX IF EXISTS public.customers_auth_user_id_uidx;
CREATE UNIQUE INDEX customers_auth_user_id_uidx
  ON public.customers (auth_user_id);

NOTIFY pgrst, 'reload schema';

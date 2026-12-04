ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS gift_tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_giftable boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS dispatch_days smallint NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_new_arrival boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_dispatch_days_range'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_dispatch_days_range
      CHECK (dispatch_days BETWEEN 0 AND 30) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.products VALIDATE CONSTRAINT products_dispatch_days_range;

CREATE INDEX IF NOT EXISTS products_active_featured_sort_idx
  ON public.products (is_featured DESC, sort_order, created_at DESC)
  WHERE active = true;

CREATE INDEX IF NOT EXISTS products_gift_tags_gin_idx
  ON public.products USING gin (gift_tags);

NOTIFY pgrst, 'reload schema';

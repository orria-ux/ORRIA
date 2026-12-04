-- ORRIA storefront SEO fields. Additive only; existing product and category data is retained.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS meta_keywords text,
  ADD COLUMN IF NOT EXISTS image_alt text;

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS meta_keywords text,
  ADD COLUMN IF NOT EXISTS image_url text;

ALTER TABLE public.product_images
  ADD COLUMN IF NOT EXISTS alt_text text;

CREATE INDEX IF NOT EXISTS products_active_slug_idx
  ON public.products (slug)
  WHERE active = true;

CREATE INDEX IF NOT EXISTS products_active_category_idx
  ON public.products (category_id)
  WHERE active = true;

NOTIFY pgrst, 'reload schema';

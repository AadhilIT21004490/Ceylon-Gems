-- Ceylon Lueur gemstone inventory
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It is safe to re-run: every statement checks whether its object already exists.

-- ---------------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.gemstone_sku_seq START 1001;

CREATE TABLE IF NOT EXISTS public.gemstones (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE DEFAULT ('CL-' || nextval('public.gemstone_sku_seq')::text),
  gemstone_type TEXT NOT NULL,
  shape_cut TEXT NOT NULL,
  carat_weight NUMERIC(6, 2) NOT NULL CHECK (carat_weight > 0),
  color_hue TEXT NOT NULL,
  dimensions_mm TEXT NOT NULL,
  clarity_grade TEXT NOT NULL,
  treatment_status TEXT NOT NULL,
  origin_country TEXT NOT NULL,
  certificate_report_url TEXT,
  price_usd NUMERIC(10, 2) CHECK (price_usd >= 0),
  stock_qty INTEGER NOT NULL DEFAULT 1 CHECK (stock_qty >= 0),
  availability_status TEXT NOT NULL DEFAULT 'In Stock'
    CHECK (availability_status IN ('In Stock', 'Reserved', 'Sold Out', 'Made to Order')),
  -- Public URL of the photo in the gemstone-media storage bucket.
  -- Nullable so that bulk-imported stones can get their photo added afterwards.
  image_data TEXT,
  -- Hides a stone from the public website without deleting it.
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER SEQUENCE public.gemstone_sku_seq OWNED BY public.gemstones.sku;

-- Indexes for fast storefront filtering
CREATE INDEX IF NOT EXISTS idx_gemstones_filters
  ON public.gemstones (gemstone_type, shape_cut, treatment_status, availability_status, carat_weight);
CREATE INDEX IF NOT EXISTS idx_gemstones_created_at ON public.gemstones (created_at DESC);

-- Keep updated_at current on every edit
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS gemstones_set_updated_at ON public.gemstones;
CREATE TRIGGER gemstones_set_updated_at
  BEFORE UPDATE ON public.gemstones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Who counts as an admin
-- ---------------------------------------------------------------------------
-- An admin is a Supabase Auth user whose app_metadata contains "role": "admin".
-- app_metadata can only be changed with the service role (dashboard / SQL),
-- so a visitor who signs up on their own can never give themselves this role.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', FALSE);
$$;

-- ---------------------------------------------------------------------------
-- 3. Table access + Row-Level Security
-- ---------------------------------------------------------------------------
-- Projects with "automatically expose new tables" turned off give the API roles
-- no access to new tables, so grant it explicitly. RLS below still decides
-- which rows each role may actually read or change.

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.gemstones TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.gemstones TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.gemstone_sku_seq TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

ALTER TABLE public.gemstones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view visible gemstones" ON public.gemstones;
CREATE POLICY "Public can view visible gemstones"
  ON public.gemstones FOR SELECT
  TO anon, authenticated
  USING (is_visible OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can insert gemstones" ON public.gemstones;
CREATE POLICY "Admins can insert gemstones"
  ON public.gemstones FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can update gemstones" ON public.gemstones;
CREATE POLICY "Admins can update gemstones"
  ON public.gemstones FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can delete gemstones" ON public.gemstones;
CREATE POLICY "Admins can delete gemstones"
  ON public.gemstones FOR DELETE
  TO authenticated
  USING ((SELECT public.is_admin()));

-- ---------------------------------------------------------------------------
-- 4. Storage bucket for gemstone photos and certificate reports
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'gemstone-media',
  'gemstone-media',
  TRUE,
  10485760, -- 10 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Anyone can view files (the bucket is public); only admins can change them.
-- Supabase Storage needs SELECT as well as DELETE to remove a file.
DROP POLICY IF EXISTS "Admins can read gemstone media" ON storage.objects;
CREATE POLICY "Admins can read gemstone media"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'gemstone-media' AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can upload gemstone media" ON storage.objects;
CREATE POLICY "Admins can upload gemstone media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'gemstone-media' AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can update gemstone media" ON storage.objects;
CREATE POLICY "Admins can update gemstone media"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'gemstone-media' AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can delete gemstone media" ON storage.objects;
CREATE POLICY "Admins can delete gemstone media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'gemstone-media' AND (SELECT public.is_admin()));

-- ---------------------------------------------------------------------------
-- 5. Make your login an admin
-- ---------------------------------------------------------------------------
-- First create the user in the dashboard: Authentication -> Users -> Add user
-- (tick "Auto Confirm User"). Then replace the email below and run:
--
-- UPDATE auth.users
--   SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
--   WHERE email = 'you@example.com';
--
-- The user must log out and back in for the new role to take effect.

-- To get it running
-- Create the database. In Supabase, go to SQL Editor, paste supabase/schema.sql and run it. It creates the gemstones table, the access rules (RLS) and a storage bucket called gemstone-media for photos and certificates.
-- Add your keys. Copy .env.example to .env.local and fill in your project URL and publishable key. You need to rebuild or restart after this, because Next.js reads these values at build time.
-- Create your admin login. In Supabase, go to Authentication → Users → Add user. Then run the one-line SQL at the bottom of schema.sql to make that user an admin. Only admins can log in or change data. Anyone else who signs up is turned away, even with a valid password.

-- What's included
-- Login and protection: every /dbportal page sends logged-out visitors to /dbportal/login. Each save, edit or delete checks admin status again on the server, and the database enforces the same rules. There's a logout button in the header.
-- Dashboard: summary figures (total stones, in stock, reserved / sold, total carat), search by colour, origin or SKU, the four filter dropdowns, sortable columns and 20 stones per page.
-- Actions on each row: edit, change availability straight from the status badge, duplicate (opens the copy for editing) and delete with a confirmation dialog.
-- Add and edit form: every field and dropdown from your list. Dimensions are entered as three boxes (length, width, depth). You can replace or remove the photo or certificate on its own without re-uploading the other. Setting stock to 0 switches availability to Sold Out automatically.
-- Import Excel: accepts .xlsx or .csv, with a downloadable template. It checks every row first and lists any problems, then saves the whole batch at once, so a failed import never adds half the rows.

-- Where I changed your spec
-- Photos are uploaded files, not base64. Photos go into Supabase Storage and the table keeps a link to each one, as your spec recommended. Large photos are shrunk before upload. Deleting or replacing a stone also deletes its old files, unless a duplicated stone still uses them.
-- Two columns added: sku, generated automatically as CL-1001, CL-1002 and so on (you can type your own), and is_visible, a "Show on website" tickbox for hiding a stone without deleting it.
-- The photo column can be empty. Photos can't go in a spreadsheet, so imported stones can be saved without one. The add form still requires a photo.
-- Certificates can be PDFs as well as images.
-- Your spec skipped section 3. I treated it as the add page, which uses the same form as edit.

-- The shop pages don't read from the database yet. They still show the sample stones built into the code, so stones you add in the portal won't appear on the shop until the shop is switched over. Want me to do that next?
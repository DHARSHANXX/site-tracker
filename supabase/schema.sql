-- =====================================================================
-- SITE TRACKER v4 — Clean Database Schema & Security Rules (RLS)
-- Paste this ENTIRE file into Supabase -> SQL Editor -> Run
--
-- KEY FEATURES & SECURITY:
--   1. NO Staff role. Every approved user is an Admin.
--   2. HARD MAXIMUM of 5 approved users (advisory-locked trigger).
--   3. Sections + Floors (with sq ft area + Common floor per section).
--   4. 6 Categories incl. Transport, Food, Miscellaneous (இதர).
--   5. Remembered Work Types. Work Stages removed (no expenses deleted!).
--   6. Safe upgrade: existing expenses migrate cleanly to "Common" floor.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 1. APP USERS (Max 5 Approved Admins)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_users (
  user_id     uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       text NOT NULL UNIQUE,
  full_name   text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'blocked')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_users DROP COLUMN IF EXISTS role;

CREATE OR REPLACE FUNCTION public.enforce_approved_user_limits()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  approved_count integer;
  remaining_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(987654321);

  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status <> 'approved') THEN
    SELECT count(*) INTO approved_count
    FROM public.app_users
    WHERE status = 'approved' AND user_id <> NEW.user_id;

    IF approved_count >= 5 THEN
      RAISE EXCEPTION 'Maximum of 5 approved users reached. Block a user first to approve someone new.';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'approved' AND NEW.status <> 'approved' THEN
    SELECT count(*) INTO remaining_count
    FROM public.app_users
    WHERE status = 'approved' AND user_id <> OLD.user_id;

    IF remaining_count = 0 THEN
      RAISE EXCEPTION 'Cannot block or remove the last approved Admin user.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_approved_user_limits ON public.app_users;
CREATE TRIGGER trg_enforce_approved_user_limits
  BEFORE INSERT OR UPDATE ON public.app_users
  FOR EACH ROW EXECUTE FUNCTION public.enforce_approved_user_limits();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_count integer;
  derived_name text;
BEGIN
  SELECT count(*) INTO existing_count FROM public.app_users;
  derived_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );

  INSERT INTO public.app_users (user_id, email, full_name, status)
  VALUES (
    NEW.id,
    NEW.email,
    derived_name,
    CASE WHEN existing_count = 0 THEN 'approved' ELSE 'pending' END
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ---------------------------------------------------------------------
-- 2. SECURITY HELPER
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_approved_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.app_users
    WHERE user_id = auth.uid() AND status = 'approved'
  );
$$;

-- ---------------------------------------------------------------------
-- 3. PROJECTS & SECTIONS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL CHECK (length(trim(name)) > 0),
  client_name  text NOT NULL DEFAULT '',
  status       text NOT NULL DEFAULT 'ongoing' CHECK (status IN ('ongoing', 'completed')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_sections (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id     uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name           text NOT NULL CHECK (length(trim(name)) > 0),
  agreed_amount  numeric(14,2) NOT NULL DEFAULT 0 CHECK (agreed_amount >= 0),
  sort_order     integer NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sections_project ON public.project_sections(project_id, sort_order);

-- ---------------------------------------------------------------------
-- 4. SECTION FLOORS (Sq Ft Area + Common Floor per Section)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.section_floors (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id  uuid NOT NULL REFERENCES public.project_sections(id) ON DELETE CASCADE,
  name        text NOT NULL CHECK (length(trim(name)) > 0),
  area_sqft   numeric(12,2) NOT NULL DEFAULT 0 CHECK (area_sqft >= 0),
  is_common   boolean NOT NULL DEFAULT false,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_floors_section ON public.section_floors(section_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_common_floor_per_section
  ON public.section_floors(section_id)
  WHERE is_common = true;

-- ---------------------------------------------------------------------
-- 5. WORK TYPES (Remembered Sub-Categories)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.work_types (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (length(trim(name)) > 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_work_types_name_lower
  ON public.work_types(lower(trim(name)));

INSERT INTO public.work_types (name)
VALUES ('Footing'), ('Filling'), ('Brickwork'), ('Plastering'), ('Tile')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 6. MONEY IN (Project-level client payments)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.money_in (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date          date NOT NULL,
  project_id    uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  amount        numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_mode  text NOT NULL CHECK (payment_mode IN ('Cash', 'UPI', 'Bank Transfer', 'Cheque')),
  note          text NOT NULL DEFAULT '',
  created_by    uuid NOT NULL REFERENCES auth.users(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_money_in_project ON public.money_in(project_id);
CREATE INDEX IF NOT EXISTS idx_money_in_date ON public.money_in(date DESC);

-- ---------------------------------------------------------------------
-- 7. MONEY OUT (6 Categories + Floor + Work Type)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.money_out (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date             date NOT NULL,
  project_id       uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  section_id       uuid NOT NULL REFERENCES public.project_sections(id) ON DELETE CASCADE,
  floor_id         uuid REFERENCES public.section_floors(id) ON DELETE SET NULL,
  category         text NOT NULL,
  work_type        text NOT NULL DEFAULT '',
  description      text NOT NULL CHECK (length(trim(description)) > 0),
  amount           numeric(14,2) NOT NULL CHECK (amount > 0),
  paid_to          text NOT NULL DEFAULT '',
  payment_mode     text NOT NULL CHECK (payment_mode IN ('Cash', 'UPI', 'Bank Transfer', 'Cheque')),
  bill_photo_path  text,
  created_by       uuid NOT NULL REFERENCES auth.users(id),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.money_out ADD COLUMN IF NOT EXISTS floor_id uuid REFERENCES public.section_floors(id) ON DELETE SET NULL;
ALTER TABLE public.money_out ADD COLUMN IF NOT EXISTS work_type text NOT NULL DEFAULT '';

ALTER TABLE public.money_out DROP CONSTRAINT IF EXISTS money_out_category_check;
ALTER TABLE public.money_out
  ADD CONSTRAINT money_out_category_check
  CHECK (category IN (
    'Labour',
    'Material',
    'Transport',
    'Food',
    'Site Expenses',
    'Miscellaneous (இதர)'
  ));

CREATE INDEX IF NOT EXISTS idx_money_out_project ON public.money_out(project_id);
CREATE INDEX IF NOT EXISTS idx_money_out_section ON public.money_out(section_id);
CREATE INDEX IF NOT EXISTS idx_money_out_floor ON public.money_out(floor_id);
CREATE INDEX IF NOT EXISTS idx_money_out_date ON public.money_out(date DESC);

-- Safe migration: ensure every section has a Common floor and assign old NULL expenses to Common
DO $$
DECLARE
  sec record;
  common_floor_id uuid;
BEGIN
  FOR sec IN SELECT id FROM public.project_sections LOOP
    SELECT id INTO common_floor_id
    FROM public.section_floors
    WHERE section_id = sec.id AND is_common = true
    LIMIT 1;

    IF common_floor_id IS NULL THEN
      INSERT INTO public.section_floors (section_id, name, area_sqft, is_common, sort_order)
      VALUES (sec.id, 'Common', 0, true, 999)
      RETURNING id INTO common_floor_id;
    END IF;

    UPDATE public.money_out
    SET floor_id = common_floor_id
    WHERE section_id = sec.id AND floor_id IS NULL;
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------
-- 8. APP SETTINGS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (Approved Admins ONLY — max 5 users)
-- ---------------------------------------------------------------------
ALTER TABLE public.app_users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_sections  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.section_floors    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_types        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_in          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_out         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings      ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "app_users_select_own_or_admin" ON public.app_users;
CREATE POLICY "app_users_select_own_or_admin"
  ON public.app_users FOR SELECT
  USING (user_id = auth.uid() OR public.is_approved_admin());

DROP POLICY IF EXISTS "app_users_admin_update" ON public.app_users;
CREATE POLICY "app_users_admin_update"
  ON public.app_users FOR UPDATE
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "projects_admin_all" ON public.projects;
CREATE POLICY "projects_admin_all"
  ON public.projects FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "project_sections_admin_all" ON public.project_sections;
CREATE POLICY "project_sections_admin_all"
  ON public.project_sections FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "section_floors_admin_all" ON public.section_floors;
CREATE POLICY "section_floors_admin_all"
  ON public.section_floors FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "work_types_admin_all" ON public.work_types;
CREATE POLICY "work_types_admin_all"
  ON public.work_types FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "money_in_admin_all" ON public.money_in;
CREATE POLICY "money_in_admin_all"
  ON public.money_in FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "money_out_admin_all" ON public.money_out;
CREATE POLICY "money_out_admin_all"
  ON public.money_out FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

DROP POLICY IF EXISTS "app_settings_admin_all" ON public.app_settings;
CREATE POLICY "app_settings_admin_all"
  ON public.app_settings FOR ALL
  USING (public.is_approved_admin())
  WITH CHECK (public.is_approved_admin());

-- ---------------------------------------------------------------------
-- 10. EXPLICIT LEAST-PRIVILEGE GRANTS (Required when auto-grant is OFF)
--     - `anon` (logged-out): ZERO access to any table, sequence, or API function
--     - `authenticated` (logged-in): explicit table/function grants, gated by RLS
--       so ONLY up to 5 approved Admins can read or write any data
-- ---------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;

-- Revoke everything from PUBLIC and anon across all app tables
REVOKE ALL ON TABLE
  public.app_users,
  public.projects,
  public.project_sections,
  public.section_floors,
  public.work_types,
  public.money_in,
  public.money_out,
  public.app_settings
FROM PUBLIC, anon;

-- Grant only needed privileges to logged-in users (RLS still enforces Approved Admin only!)
GRANT SELECT, UPDATE ON TABLE public.app_users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.projects,
  public.project_sections,
  public.section_floors,
  public.work_types,
  public.money_in,
  public.money_out,
  public.app_settings
TO authenticated;

-- Sequences (future-proof; current tables use UUIDs)
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ---------------------------------------------------------------------
-- 11. PRIVATE STORAGE BUCKET FOR BILL PHOTOS
-- ---------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('bill_photos', 'bill_photos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "bill_photos_admin_all" ON storage.objects;
CREATE POLICY "bill_photos_admin_all"
  ON storage.objects FOR ALL
  USING (bucket_id = 'bill_photos' AND public.is_approved_admin())
  WITH CHECK (bucket_id = 'bill_photos' AND public.is_approved_admin());

-- ---------------------------------------------------------------------
-- 12. ATOMIC RESTORE RPC (v4 — no stages; preserves all expenses)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.restore_site_tracker_data(payload jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_approved_admin() THEN
    RAISE EXCEPTION 'Only an approved Admin can restore backups';
  END IF;

  DELETE FROM public.money_out;
  DELETE FROM public.money_in;
  DELETE FROM public.section_floors;
  DELETE FROM public.project_sections;
  DELETE FROM public.projects;

  INSERT INTO public.projects (id, name, client_name, status, created_at, updated_at)
  SELECT
    (elem->>'id')::uuid,
    elem->>'name',
    COALESCE(elem->>'client_name', ''),
    COALESCE(elem->>'status', 'ongoing'),
    COALESCE((elem->>'created_at')::timestamptz, now()),
    COALESCE((elem->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(payload->'projects', '[]'::jsonb)) AS elem;

  INSERT INTO public.project_sections (id, project_id, name, agreed_amount, sort_order, created_at, updated_at)
  SELECT
    (elem->>'id')::uuid,
    (elem->>'project_id')::uuid,
    elem->>'name',
    COALESCE((elem->>'agreed_amount')::numeric, 0),
    COALESCE((elem->>'sort_order')::integer, 0),
    COALESCE((elem->>'created_at')::timestamptz, now()),
    COALESCE((elem->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(payload->'project_sections', '[]'::jsonb)) AS elem;

  INSERT INTO public.section_floors (id, section_id, name, area_sqft, is_common, sort_order, created_at, updated_at)
  SELECT
    (elem->>'id')::uuid,
    (elem->>'section_id')::uuid,
    elem->>'name',
    COALESCE((elem->>'area_sqft')::numeric, 0),
    COALESCE((elem->>'is_common')::boolean, false),
    COALESCE((elem->>'sort_order')::integer, 0),
    COALESCE((elem->>'created_at')::timestamptz, now()),
    COALESCE((elem->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(payload->'section_floors', '[]'::jsonb)) AS elem;

  INSERT INTO public.work_types (name)
  SELECT trim(elem->>'name')
  FROM jsonb_array_elements(COALESCE(payload->'work_types', '[]'::jsonb)) AS elem
  WHERE length(trim(COALESCE(elem->>'name', ''))) > 0
  ON CONFLICT DO NOTHING;

  INSERT INTO public.money_in (id, date, project_id, amount, payment_mode, note, created_by, created_at)
  SELECT
    (elem->>'id')::uuid,
    (elem->>'date')::date,
    (elem->>'project_id')::uuid,
    (elem->>'amount')::numeric,
    elem->>'payment_mode',
    COALESCE(elem->>'note', ''),
    COALESCE(
      (SELECT u.id FROM auth.users u WHERE u.id = NULLIF(elem->>'created_by', '')::uuid),
      auth.uid()
    ),
    COALESCE((elem->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(payload->'money_in', '[]'::jsonb)) AS elem;

  INSERT INTO public.money_out (
    id, date, project_id, section_id, floor_id, category, work_type, description,
    amount, paid_to, payment_mode, bill_photo_path, created_by, created_at, updated_at
  )
  SELECT
    (elem->>'id')::uuid,
    (elem->>'date')::date,
    (elem->>'project_id')::uuid,
    (elem->>'section_id')::uuid,
    NULLIF(elem->>'floor_id', '')::uuid,
    elem->>'category',
    COALESCE(elem->>'work_type', ''),
    elem->>'description',
    (elem->>'amount')::numeric,
    COALESCE(elem->>'paid_to', ''),
    elem->>'payment_mode',
    NULLIF(elem->>'bill_photo_path', ''),
    COALESCE(
      (SELECT u.id FROM auth.users u WHERE u.id = NULLIF(elem->>'created_by', '')::uuid),
      auth.uid()
    ),
    COALESCE((elem->>'created_at')::timestamptz, now()),
    COALESCE((elem->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(payload->'money_out', '[]'::jsonb)) AS elem;

  IF payload ? 'last_backup_at' AND NULLIF(payload->>'last_backup_at', '') IS NOT NULL THEN
    INSERT INTO public.app_settings (key, value, updated_at)
    VALUES ('last_backup_at', to_jsonb(payload->>'last_backup_at'), now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
  END IF;
END;
$$;

-- Function grants (placed AFTER all functions are created)
REVOKE ALL ON FUNCTION public.is_approved_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.restore_site_tracker_data(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_site_tracker_data(jsonb) TO authenticated;

-- Trigger functions are internal only — no direct API execution allowed
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_approved_user_limits() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- 13. REALTIME SYNC
-- ---------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'app_users', 'projects', 'project_sections', 'section_floors',
    'work_types', 'money_in', 'money_out', 'app_settings'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END;
$$;

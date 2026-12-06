-- ============================================================================
-- GLOBAL CREATIONS - Migration 0007: Users Table, Auth Sync Triggers & RLS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT NOT NULL DEFAULT 'User',
  business_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'customer',
  auth_provider TEXT NOT NULL DEFAULT 'email',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_sign_in_at TIMESTAMPTZ,
  last_login_ip TEXT,
  login_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_phone ON public.users(phone);
CREATE INDEX IF NOT EXISTS idx_users_last_sign_in ON public.users(last_sign_in_at DESC);

DROP TRIGGER IF EXISTS trg_touch_users ON public.users;
CREATE TRIGGER trg_touch_users
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- Enable RLS & Grants
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_select_own_or_admin" ON public.users
  FOR SELECT USING (auth.uid() = id OR public.is_active_admin());

CREATE POLICY "users_update_own_or_admin" ON public.users
  FOR UPDATE USING (auth.uid() = id OR public.has_permission('admins.manage'))
  WITH CHECK (auth.uid() = id OR public.has_permission('admins.manage'));

CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id OR public.is_active_admin());

GRANT ALL PRIVILEGES ON TABLE public.users TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.users TO authenticated;

-- Sync trigger: automatically mirror auth.users sign-ups & sign-ins into public.users & public.profiles
CREATE OR REPLACE FUNCTION public.sync_auth_user_to_public()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_biz TEXT;
  v_phone TEXT;
  v_provider TEXT;
  v_role TEXT;
BEGIN
  v_name := COALESCE(
    NULLIF(BTRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'user'), '@', 1)
  );
  v_biz := NULLIF(BTRIM(NEW.raw_user_meta_data->>'business_name'), '');
  v_phone := COALESCE(NULLIF(BTRIM(NEW.phone), ''), NULLIF(BTRIM(NEW.raw_user_meta_data->>'phone'), ''));
  v_provider := COALESCE(NULLIF(BTRIM(NEW.raw_app_meta_data->>'provider'), ''), 'email');

  SELECT COALESCE(ar.slug, 'customer') INTO v_role
  FROM public.admin_memberships am
  JOIN public.admin_roles ar ON ar.id = am.role_id
  WHERE am.user_id = NEW.id AND am.is_active = TRUE
  LIMIT 1;
  v_role := COALESCE(v_role, 'customer');

  INSERT INTO public.profiles (id, full_name, business_name, email, phone)
  VALUES (NEW.id, v_name, v_biz, NEW.email, v_phone)
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.profiles.full_name),
    business_name = COALESCE(EXCLUDED.business_name, public.profiles.business_name),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone);

  INSERT INTO public.users (
    id, email, full_name, business_name, phone, role, auth_provider,
    email_verified, last_sign_in_at, login_count
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_name,
    v_biz,
    v_phone,
    v_role,
    v_provider,
    (NEW.email_confirmed_at IS NOT NULL),
    NEW.last_sign_in_at,
    CASE WHEN NEW.last_sign_in_at IS NOT NULL THEN 1 ELSE 0 END
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.users.email),
    full_name = COALESCE(NULLIF(EXCLUDED.full_name, ''), public.users.full_name),
    business_name = COALESCE(EXCLUDED.business_name, public.users.business_name),
    phone = COALESCE(EXCLUDED.phone, public.users.phone),
    role = EXCLUDED.role,
    email_verified = EXCLUDED.email_verified,
    last_sign_in_at = COALESCE(EXCLUDED.last_sign_in_at, public.users.last_sign_in_at),
    login_count = CASE
      WHEN NEW.last_sign_in_at IS DISTINCT FROM OLD.last_sign_in_at AND NEW.last_sign_in_at IS NOT NULL
      THEN public.users.login_count + 1
      ELSE public.users.login_count
    END;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_auth_user_insert ON auth.users;
CREATE TRIGGER trg_sync_auth_user_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_auth_user_to_public();

DROP TRIGGER IF EXISTS trg_sync_auth_user_login ON auth.users;
CREATE TRIGGER trg_sync_auth_user_login
  AFTER UPDATE OF last_sign_in_at, email_confirmed_at, email, phone, raw_user_meta_data ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_auth_user_to_public();

-- Backfill any existing auth.users into public.users & public.profiles
INSERT INTO public.profiles (id, full_name, business_name, email, phone)
SELECT
  au.id,
  COALESCE(NULLIF(BTRIM(au.raw_user_meta_data->>'full_name'), ''), SPLIT_PART(COALESCE(au.email, 'user'), '@', 1)),
  NULLIF(BTRIM(au.raw_user_meta_data->>'business_name'), ''),
  au.email,
  COALESCE(NULLIF(BTRIM(au.phone), ''), NULLIF(BTRIM(au.raw_user_meta_data->>'phone'), ''))
FROM auth.users au
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.users (
  id, email, full_name, business_name, phone, role, auth_provider,
  email_verified, last_sign_in_at, login_count
)
SELECT
  au.id,
  au.email,
  COALESCE(p.full_name, NULLIF(BTRIM(au.raw_user_meta_data->>'full_name'), ''), SPLIT_PART(COALESCE(au.email, 'user'), '@', 1)),
  COALESCE(p.business_name, NULLIF(BTRIM(au.raw_user_meta_data->>'business_name'), '')),
  COALESCE(p.phone, NULLIF(BTRIM(au.phone), ''), NULLIF(BTRIM(au.raw_user_meta_data->>'phone'), '')),
  COALESCE(ar.slug, 'customer'),
  COALESCE(NULLIF(BTRIM(au.raw_app_meta_data->>'provider'), ''), 'email'),
  (au.email_confirmed_at IS NOT NULL),
  au.last_sign_in_at,
  CASE WHEN au.last_sign_in_at IS NOT NULL THEN 1 ELSE 0 END
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
LEFT JOIN public.admin_memberships am ON am.user_id = au.id AND am.is_active = TRUE
LEFT JOIN public.admin_roles ar ON ar.id = am.role_id
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  email_verified = EXCLUDED.email_verified,
  last_sign_in_at = COALESCE(EXCLUDED.last_sign_in_at, public.users.last_sign_in_at);

-- Add public.users to Supabase Realtime publication
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

-- Worker Bee RLS Starter — battle-tested policy templates
-- Apply with: supabase db push  OR  paste into Supabase SQL editor
-- Replace: <table>, <user_col>, <role> with your real names

-- ── 1. Enable RLS on table ──────────────────────────────────────────────────
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;

-- ── 2. User-owns-row (most common) ──────────────────────────────────────────
-- User can read/write only their own rows
CREATE POLICY "user owns row"
  ON <table>
  FOR ALL
  USING (auth.uid() = <user_col>)
  WITH CHECK (auth.uid() = <user_col>);

-- ── 3. Public read, authenticated write ─────────────────────────────────────
-- Public can browse, only logged-in users can modify
CREATE POLICY "public read"
  ON <table> FOR SELECT
  USING (true);

CREATE POLICY "authenticated write"
  ON <table> FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "owner update"
  ON <table> FOR UPDATE
  USING (auth.uid() = <user_col>);

CREATE POLICY "owner delete"
  ON <table> FOR DELETE
  USING (auth.uid() = <user_col>);

-- ── 4. Admin bypass (service role) ──────────────────────────────────────────
-- Admin can do everything — wire to SUPABASE_SERVICE_ROLE_KEY client (bypasses RLS entirely)
-- Note: service role client never goes to the browser. This policy is a belt-and-suspenders
-- for Postgres-level access grants if you ever connect directly.
CREATE POLICY "admin bypass"
  ON <table>
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- ── 5. Role-based access ─────────────────────────────────────────────────────
-- Only users with a specific role can see this table
CREATE POLICY "role gated read"
  ON <table> FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = '<role>'
    )
  );

-- ── 6. Vendor-scoped (multi-tenant) ─────────────────────────────────────────
-- Vendors see only their own listings/orders
-- Assumes: <table>.vendor_id references profiles.id
CREATE POLICY "vendor scoped"
  ON <table>
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.id = <table>.vendor_id
        AND profiles.role IN ('vendor', 'admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role IN ('vendor', 'admin', 'super_admin')
    )
  );

-- ── 7. Time-windowed access ──────────────────────────────────────────────────
-- Users can only read rows created in the last N days
CREATE POLICY "recent only"
  ON <table> FOR SELECT
  USING (
    auth.uid() = <user_col>
    AND created_at > now() - interval '90 days'
  );

-- ── 8. Profiles table (standard setup) ──────────────────────────────────────
-- The profiles table is the source of truth for roles
CREATE TABLE IF NOT EXISTS profiles (
  id        uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  role      text NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer','vendor','admin','super_admin')),
  full_name text,
  email     text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users see own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "users update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = 'buyer'); -- prevent self-elevation

CREATE POLICY "admin sees all profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')
    )
  );

-- ── 9. Auto-create profile on signup (trigger) ───────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (new.id, new.email);
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

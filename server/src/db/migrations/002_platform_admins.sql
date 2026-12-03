-- MenuIA platform administrators: the people who run MenuIA itself.
-- Not tied to any restaurant; created only with `npm run platform:admin` (no public signup).
CREATE TABLE platform_admins (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT platform_admins_email_lower CHECK (email = lower(email))
);

-- Same as every other table: no policies, so Supabase's public REST API can't read it.
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;

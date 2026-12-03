-- MenuIA — initial schema (7 tables). Multi-tenant: every table carries restaurant_id.
-- gen_random_uuid() is built into PostgreSQL 13+.

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ── restaurants ────────────────────────────────────────────
CREATE TABLE restaurants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(255) NOT NULL,
  slug            VARCHAR(100) NOT NULL UNIQUE,
  description     TEXT,
  cuisine_type    VARCHAR(100),               -- feeds the AI prompt ("Restaurante tipo")
  logo_url        TEXT,
  cover_image_url TEXT,
  address         TEXT,
  city            VARCHAR(100),
  phone           VARCHAR(20),
  timezone        VARCHAR(50) NOT NULL DEFAULT 'America/Bogota',
  currency        VARCHAR(3)  NOT NULL DEFAULT 'COP',
  is_active       BOOLEAN     NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT restaurants_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
CREATE TRIGGER restaurants_updated_at BEFORE UPDATE ON restaurants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── categories ─────────────────────────────────────────────
CREATE TABLE categories (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name           VARCHAR(255) NOT NULL,
  slug           VARCHAR(100) NOT NULL,
  display_order  INTEGER NOT NULL DEFAULT 0,
  image_url      TEXT,
  time_available JSONB,                       -- {"start":"06:00","end":"11:00"} or NULL = all day
  is_active      BOOLEAN NOT NULL DEFAULT true, -- hidden from the menu when false
  deleted_at     TIMESTAMPTZ,                 -- soft delete
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX categories_restaurant_slug ON categories (restaurant_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX categories_restaurant_order ON categories (restaurant_id, display_order);

-- ── menu_items ─────────────────────────────────────────────
CREATE TABLE menu_items (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id      UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  category_id        UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name               VARCHAR(255) NOT NULL,
  slug               VARCHAR(100) NOT NULL,
  description        TEXT,                    -- original owner text
  ai_description     TEXT,                    -- AI-rewritten version
  use_ai_description BOOLEAN NOT NULL DEFAULT false, -- which version the menu shows
  price              DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  image_url          TEXT,
  allergens          JSONB NOT NULL DEFAULT '[]'::jsonb,
  dietary_tags       JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_popular         BOOLEAN NOT NULL DEFAULT false, -- recalculated hourly from events
  display_order      INTEGER NOT NULL DEFAULT 0,
  is_active          BOOLEAN NOT NULL DEFAULT true,
  deleted_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX menu_items_restaurant_slug ON menu_items (restaurant_id, slug) WHERE deleted_at IS NULL;
CREATE INDEX menu_items_category_order ON menu_items (category_id, display_order);
CREATE INDEX menu_items_restaurant ON menu_items (restaurant_id);
CREATE TRIGGER menu_items_updated_at BEFORE UPDATE ON menu_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── cross_sell_rules ───────────────────────────────────────
CREATE TABLE cross_sell_rules (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id     UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  source_item_id    UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  suggested_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  suggestion_type   VARCHAR(50) NOT NULL DEFAULT 'complement'
                    CHECK (suggestion_type IN ('complement', 'drink', 'dessert', 'upsell')),
  display_text      VARCHAR(255),
  priority          INTEGER NOT NULL DEFAULT 0,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cross_sell_not_self CHECK (source_item_id <> suggested_item_id),
  CONSTRAINT cross_sell_unique UNIQUE (source_item_id, suggested_item_id)
);
CREATE INDEX cross_sell_restaurant ON cross_sell_rules (restaurant_id, source_item_id, priority);

-- ── events ─────────────────────────────────────────────────
CREATE TABLE events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  session_id    VARCHAR(100) NOT NULL,
  event_type    VARCHAR(50) NOT NULL CHECK (event_type IN (
                  'menu_view', 'category_view', 'item_view', 'item_tap',
                  'suggestion_shown', 'suggestion_tapped', 'filter_applied', 'badge_clicked')),
  item_id       UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  category_id   UUID REFERENCES categories(id) ON DELETE SET NULL,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  device_type   VARCHAR(20) CHECK (device_type IN ('mobile', 'tablet', 'desktop')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX events_restaurant_time ON events (restaurant_id, created_at);
CREATE INDEX events_restaurant_type_time ON events (restaurant_id, event_type, created_at);

-- ── admin_users ────────────────────────────────────────────
CREATE TABLE admin_users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  role          VARCHAR(20) NOT NULL DEFAULT 'manager' CHECK (role IN ('owner', 'manager')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT admin_users_email_lower CHECK (email = lower(email))
);
CREATE INDEX admin_users_restaurant ON admin_users (restaurant_id);

-- ── daily_stats (aggregated nightly from events) ───────────
CREATE TABLE daily_stats (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id    UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  date             DATE NOT NULL,
  total_views      INTEGER NOT NULL DEFAULT 0,
  unique_sessions  INTEGER NOT NULL DEFAULT 0,
  top_items        JSONB NOT NULL DEFAULT '[]'::jsonb,
  peak_hours       JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggestion_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_stats_unique UNIQUE (restaurant_id, date)
);

-- ── Row-level security ─────────────────────────────────────
-- On Supabase every public table is reachable through its auto REST API with the
-- anon key. RLS ON with no policies blocks that path entirely; the Express API
-- connects as the table owner (bypasses RLS) and scopes every query by restaurant_id.
ALTER TABLE restaurants      ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories       ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items       ENABLE ROW LEVEL SECURITY;
ALTER TABLE cross_sell_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE events           ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users      ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_stats      ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS layouts (
  uid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  app_key TEXT NOT NULL,
  fk_site UUID NOT NULL REFERENCES sites (uid),
  source_system_key TEXT NOT NULL,
  definition JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (fk_site, key)
);

CREATE INDEX IF NOT EXISTS idx_layouts_site ON layouts (fk_site);
CREATE INDEX IF NOT EXISTS idx_layouts_site_app ON layouts (fk_site, app_key);

CREATE TABLE IF NOT EXISTS user_layout_assignments (
  uid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fk_user UUID NOT NULL REFERENCES users (uid) ON DELETE CASCADE,
  app_key TEXT NOT NULL,
  fk_layout UUID NOT NULL REFERENCES layouts (uid) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (fk_user, app_key)
);

CREATE INDEX IF NOT EXISTS idx_user_layout_assignments_layout
  ON user_layout_assignments (fk_layout);

CREATE TABLE IF NOT EXISTS orders (
  uid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  fk_site UUID NOT NULL REFERENCES sites (uid),
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  external BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open',
  fk_asset UUID NOT NULL REFERENCES assets (uid),
  fk_employee UUID REFERENCES employees (uid),
  fk_department UUID REFERENCES departments (uid),
  fk_supplier UUID REFERENCES suppliers (uid),
  planned_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  planned_duration INTERVAL NOT NULL DEFAULT INTERVAL '24 hours',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (fk_site, key),
  CONSTRAINT orders_type_check CHECK (
    type IN (
      'fault',
      'planned_repair',
      'unplanned_repair',
      'maintenance',
      'inspection'
    )
  ),
  CONSTRAINT orders_status_check CHECK (
    status IN (
      'planning',
      'open',
      'started',
      'waiting',
      'resumed',
      'done',
      'closed'
    )
  ),
  CONSTRAINT orders_duration_positive CHECK (planned_duration > INTERVAL '0'),
  CONSTRAINT orders_supplier_external_check CHECK (
    (external = TRUE) OR (fk_supplier IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_orders_site ON orders (fk_site);
CREATE INDEX IF NOT EXISTS idx_orders_asset ON orders (fk_asset);
CREATE INDEX IF NOT EXISTS idx_orders_employee ON orders (fk_employee);
CREATE INDEX IF NOT EXISTS idx_orders_department ON orders (fk_department);
CREATE INDEX IF NOT EXISTS idx_orders_supplier ON orders (fk_supplier);
CREATE INDEX IF NOT EXISTS idx_orders_planned_start ON orders (planned_start DESC);

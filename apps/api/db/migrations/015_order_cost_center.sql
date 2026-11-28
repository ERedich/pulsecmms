ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS fk_cost_center UUID REFERENCES cost_centers (uid);

UPDATE orders o
SET fk_cost_center = a.fk_cost_center
FROM assets a
WHERE a.uid = o.fk_asset
  AND o.fk_cost_center IS NULL;

ALTER TABLE orders
  ALTER COLUMN fk_cost_center SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_cost_center ON orders (fk_cost_center);

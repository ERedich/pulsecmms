CREATE TABLE IF NOT EXISTS order_number_counters (
  fk_site UUID PRIMARY KEY REFERENCES sites (uid) ON DELETE CASCADE,
  next_value BIGINT NOT NULL DEFAULT 1,
  CONSTRAINT order_number_counters_next_positive CHECK (next_value >= 1)
);

-- Existing orders: continue after the highest WO-NNNNNN key per site.
INSERT INTO order_number_counters (fk_site, next_value)
SELECT
  o.fk_site,
  COALESCE(
    MAX(
      CASE
        WHEN o.key ~ '^WO-[0-9]+$'
          THEN CAST(SUBSTRING(o.key FROM 4) AS BIGINT)
        ELSE NULL
      END
    ),
    0
  ) + 1
FROM orders o
GROUP BY o.fk_site
ON CONFLICT (fk_site) DO NOTHING;

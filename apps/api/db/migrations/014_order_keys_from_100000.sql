ALTER TABLE order_number_counters
  ALTER COLUMN next_value SET DEFAULT 100000;

-- Continue from at least 100000; keep higher counters if already past that.
UPDATE order_number_counters
SET next_value = GREATEST(
  next_value,
  100000,
  COALESCE(
    (
      SELECT MAX(CAST(o.key AS BIGINT)) + 1
      FROM orders o
      WHERE o.fk_site = order_number_counters.fk_site
        AND o.key ~ '^[0-9]+$'
    ),
    100000
  )
);

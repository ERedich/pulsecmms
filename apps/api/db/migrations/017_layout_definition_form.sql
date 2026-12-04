-- Dual layout definition: { list, form }. Migrate legacy { columns, sort, groupBy }.
UPDATE layouts
SET definition = jsonb_build_object(
  'list', definition,
  'form', jsonb_build_object(
    'sections', jsonb_build_array(
      jsonb_build_object(
        'id', 'base',
        'fields', jsonb_build_array(
          jsonb_build_object('id', 'key', 'visible', true, 'colSpan', 1),
          jsonb_build_object('id', 'name', 'visible', true, 'colSpan', 1)
        )
      )
    )
  )
),
updated_at = NOW()
WHERE definition ? 'columns'
  AND NOT (definition ? 'list');

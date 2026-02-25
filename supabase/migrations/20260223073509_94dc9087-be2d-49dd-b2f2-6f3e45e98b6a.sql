
-- Add missing stages to Realizacja pipeline (id: 00000000-0000-0000-0000-000000000002)
-- Stage "Do realizacji" already exists at sort_order 0

INSERT INTO public.pipeline_stages (id, pipeline_id, name, sort_order, color)
VALUES
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000002', 'Zamówienie towaru', 1, '#f59e0b'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000002', 'Planowanie terminu', 2, '#3b82f6'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000002', 'Montaż w toku', 3, '#8b5cf6'),
  (gen_random_uuid(), '00000000-0000-0000-0000-000000000002', 'Zakończone', 4, '#22c55e')
ON CONFLICT DO NOTHING;

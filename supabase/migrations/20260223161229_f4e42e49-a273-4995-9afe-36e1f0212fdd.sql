
-- Add "Do rozliczenia" stage between "Montaż w toku" (sort_order=3) and "Zakończone" (sort_order=4)
-- First update Zakończone to sort_order=5 and mark as is_win so it's hidden from kanban columns
UPDATE public.pipeline_stages 
SET sort_order = 5, is_win = true 
WHERE id = '0eb8913f-80dc-4dbc-aa64-8c4e2ca1241f';

-- Insert new "Do rozliczenia" stage at sort_order=4
INSERT INTO public.pipeline_stages (id, pipeline_id, name, sort_order, color, is_win, is_loss)
VALUES (
  'a1b2c3d4-5678-9012-3456-789012345678',
  '00000000-0000-0000-0000-000000000002',
  'Do rozliczenia',
  4,
  '#0ea5e9',
  false,
  false
);

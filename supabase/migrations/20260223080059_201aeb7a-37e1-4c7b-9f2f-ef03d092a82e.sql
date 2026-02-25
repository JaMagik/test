
-- Add installation planning columns to deals
ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS planned_install_window text,
  ADD COLUMN IF NOT EXISTS planned_install_from date,
  ADD COLUMN IF NOT EXISTS planned_install_to date,
  ADD COLUMN IF NOT EXISTS realization_priority text DEFAULT 'normalne',
  ADD COLUMN IF NOT EXISTS planned_install_note text;

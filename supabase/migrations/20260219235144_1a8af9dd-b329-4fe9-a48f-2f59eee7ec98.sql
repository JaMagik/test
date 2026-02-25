
-- Add outcome fields to activities table
ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS outcome text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS outcome_note text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS canceled_reason text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS canceled_by text DEFAULT NULL;

-- Add a comment for documentation
COMMENT ON COLUMN public.activities.outcome IS 'Result of the activity (e.g. connected, no_answer for calls; held, no_show for meetings)';
COMMENT ON COLUMN public.activities.outcome_note IS 'Optional short note about the outcome';
COMMENT ON COLUMN public.activities.canceled_reason IS 'Reason for cancellation (when status=canceled)';
COMMENT ON COLUMN public.activities.canceled_by IS 'Who canceled: client | company | other';

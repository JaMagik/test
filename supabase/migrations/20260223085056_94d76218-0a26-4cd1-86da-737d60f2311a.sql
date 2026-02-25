
-- Add realization status fields to deals
ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS realization_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS on_hold_reason text,
  ADD COLUMN IF NOT EXISTS on_hold_until date,
  ADD COLUMN IF NOT EXISTS on_hold_note text,
  ADD COLUMN IF NOT EXISTS ready_to_invoice_note text,
  ADD COLUMN IF NOT EXISTS status_changed_at timestamptz,
  ADD COLUMN IF NOT EXISTS status_changed_by uuid;

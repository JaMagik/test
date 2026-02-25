-- Add new offer statuses: "in_play" (W grze) and "archived" (Archiwum)
-- The offers table status column already accepts text, so no schema change needed.
-- Just ensure we have proper timeline event types support (no schema changes needed for events table either).

-- This is a no-op migration to document the new offer statuses:
-- 'draft', 'sent', 'in_play', 'accepted', 'rejected', 'archived'
-- No actual DDL needed since status is a text column.
SELECT 1;

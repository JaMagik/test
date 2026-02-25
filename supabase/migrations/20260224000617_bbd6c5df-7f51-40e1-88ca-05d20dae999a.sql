-- Fix history logging: allow new event_type values used by Offers and follow-up flows
ALTER TABLE public.events
DROP CONSTRAINT IF EXISTS events_event_type_check;

-- Keep basic validation (non-empty event_type) without blocking new feature event types
ALTER TABLE public.events
ADD CONSTRAINT events_event_type_check
CHECK (char_length(trim(event_type)) > 0);
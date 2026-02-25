-- Drop old restrictive check constraint and allow all event types used by the app
ALTER TABLE public.events DROP CONSTRAINT events_event_type_check;

ALTER TABLE public.events ADD CONSTRAINT events_event_type_check CHECK (
  event_type = ANY (ARRAY[
    'milestone'::text, 'status_change'::text, 'payment'::text, 'delivery'::text,
    'installation'::text, 'handover'::text, 'complaint'::text, 'other'::text,
    'stage_changed'::text, 'attachment_added'::text, 'comment_added'::text,
    'offer_created'::text, 'offer_accepted'::text, 'offer_rejected'::text,
    'invoice_added'::text, 'deal_created'::text, 'client_created'::text,
    'task_completed'::text, 'deal_deferred'::text, 'deal_value_changed'::text
  ])
);
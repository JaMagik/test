
-- Add new outcome/cancellation/reschedule fields to activities table
ALTER TABLE public.activities 
  ADD COLUMN IF NOT EXISTS canceled_note text,
  ADD COLUMN IF NOT EXISTS reschedule_reason text,
  ADD COLUMN IF NOT EXISTS reschedule_note text;

-- Create activity outcome dictionaries tables
CREATE TABLE IF NOT EXISTS public.activity_outcome_definitions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_type text NOT NULL, -- call, meeting, email, task
  outcome_key text NOT NULL,
  label text NOT NULL,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  result_status text DEFAULT 'done', -- done, canceled, open
  needs_follow_up boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_cancel_reason_definitions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_type text NOT NULL, -- meeting, task, etc.
  label text NOT NULL,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_reschedule_reason_definitions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_type text NOT NULL,
  label text NOT NULL,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.activity_outcome_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_cancel_reason_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_reschedule_reason_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view activity_outcome_definitions"
  ON public.activity_outcome_definitions FOR SELECT USING (true);
CREATE POLICY "Admins can manage activity_outcome_definitions"
  ON public.activity_outcome_definitions FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view activity_cancel_reason_definitions"
  ON public.activity_cancel_reason_definitions FOR SELECT USING (true);
CREATE POLICY "Admins can manage activity_cancel_reason_definitions"
  ON public.activity_cancel_reason_definitions FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view activity_reschedule_reason_definitions"
  ON public.activity_reschedule_reason_definitions FOR SELECT USING (true);
CREATE POLICY "Admins can manage activity_reschedule_reason_definitions"
  ON public.activity_reschedule_reason_definitions FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- Seed default call outcomes
INSERT INTO public.activity_outcome_definitions (activity_type, outcome_key, label, sort_order, result_status, needs_follow_up) VALUES
  ('call', 'connected', 'Dodzwoniłem się', 0, 'done', false),
  ('call', 'no_answer', 'Nie odebrał', 1, 'done', true),
  ('call', 'busy', 'Zajęte', 2, 'done', true),
  ('call', 'wrong_number', 'Błędny numer', 3, 'done', false),
  ('call', 'voicemail', 'Poczta głosowa / wiadomość', 4, 'done', false),
  ('call', 'callback_scheduled', 'Umówiono kontakt później', 5, 'done', false)
ON CONFLICT DO NOTHING;

-- Seed default meeting outcomes
INSERT INTO public.activity_outcome_definitions (activity_type, outcome_key, label, sort_order, result_status, needs_follow_up) VALUES
  ('meeting', 'held', 'Spotkanie odbyło się', 0, 'done', false),
  ('meeting', 'no_show', 'Klient nie przyszedł', 1, 'done', false),
  ('meeting', 'canceled_by_client', 'Klient odwołał', 2, 'canceled', false),
  ('meeting', 'canceled_by_company', 'My odwołaliśmy', 3, 'canceled', false),
  ('meeting', 'rescheduled', 'Przełożone', 4, 'open', false)
ON CONFLICT DO NOTHING;

-- Seed default email outcomes
INSERT INTO public.activity_outcome_definitions (activity_type, outcome_key, label, sort_order, result_status, needs_follow_up) VALUES
  ('email', 'sent', 'Wysłano', 0, 'done', false),
  ('email', 'failed', 'Nie wysłano / błąd', 1, 'done', false)
ON CONFLICT DO NOTHING;

-- Seed default cancel reasons for meeting
INSERT INTO public.activity_cancel_reason_definitions (activity_type, label, sort_order) VALUES
  ('meeting', 'Brak czasu', 0),
  ('meeting', 'Choroba', 1),
  ('meeting', 'Zmiana planów', 2),
  ('meeting', 'Poza tematem', 3),
  ('meeting', 'Inny powód', 4)
ON CONFLICT DO NOTHING;

-- Seed default reschedule reasons
INSERT INTO public.activity_reschedule_reason_definitions (activity_type, label, sort_order) VALUES
  ('meeting', 'Termin niedogodny', 0),
  ('meeting', 'Choroba', 1),
  ('meeting', 'Zmiana planów klienta', 2),
  ('meeting', 'Zmiana planów naszych', 3),
  ('meeting', 'Inny powód', 4),
  ('call', 'Termin niedogodny', 0),
  ('call', 'Klient prosił o przełożenie', 1),
  ('call', 'Inny powód', 2)
ON CONFLICT DO NOTHING;

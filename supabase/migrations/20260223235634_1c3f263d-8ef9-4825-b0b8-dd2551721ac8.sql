-- Add "Pierwszy kontakt" goal if it doesn't exist
INSERT INTO public.activity_goal_definitions (label, activity_types, sort_order, is_active)
SELECT 'Pierwszy kontakt', ARRAY['call','email','meeting'], 0, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.activity_goal_definitions WHERE label = 'Pierwszy kontakt'
);
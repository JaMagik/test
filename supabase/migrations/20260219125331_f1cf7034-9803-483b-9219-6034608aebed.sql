-- Add scope_group column
ALTER TABLE public.scope_type_definitions 
ADD COLUMN scope_group text NOT NULL DEFAULT 'KAMAN_ENERGY';

-- Merge PELLET and PELLET/DREWNO into one: rename PELLET to "Kocioł na pellet"
UPDATE public.scope_type_definitions 
SET name = 'Kocioł na pellet', scope_group = 'KAMAN_ENERGY'
WHERE id = '66c4cf2e-0978-4ec8-b7c9-70274d56640a';

-- Replace references to PELLET/DREWNO (24d876e1) with PELLET (66c4cf2e) in deals.scope_types
UPDATE public.deals
SET scope_types = array_replace(scope_types, '24d876e1-a301-4220-b6df-ebc3eda1de0e', '66c4cf2e-0978-4ec8-b7c9-70274d56640a')
WHERE '24d876e1-a301-4220-b6df-ebc3eda1de0e' = ANY(scope_types);

-- Deactivate the duplicate PELLET/DREWNO entry
UPDATE public.scope_type_definitions 
SET is_active = false 
WHERE id = '24d876e1-a301-4220-b6df-ebc3eda1de0e';

-- Assign groups to all existing types
-- KAMAN_ENERGY types
UPDATE public.scope_type_definitions SET scope_group = 'KAMAN_ENERGY' WHERE id IN (
  '3ec19c85-9fdc-4dcd-8b5f-fd2f0914811e', -- PC (Pompa ciepła)
  '373ff573-2e68-4057-aff2-005c7a8410fb', -- PV (Fotowoltaika)
  'a4d2b6da-e420-465f-a78b-296c348e850a', -- Magazyn energii
  '66c4cf2e-0978-4ec8-b7c9-70274d56640a', -- Kocioł na pellet
  '40b1039c-064e-41fa-bcc7-365b3a743007', -- Zgazowanie drewna
  '9d6dd998-2c54-4f16-86bd-dce7e6f371c6', -- Rekuperacja
  'f59e07ba-0860-48bc-85e0-fe4a296cd638'  -- Klimatyzacja
);

-- KAMAN_NEST types
UPDATE public.scope_type_definitions SET scope_group = 'KAMAN_NEST' WHERE id IN (
  'd3ded9cc-c4a2-4de0-a39b-2f9061393888', -- Okna
  '22ee7424-0b23-43fa-b652-4bdd8c2d02e9', -- Drzwi
  '7dd8f474-6fc9-4e8f-8300-f1d170857147', -- Bramy garażowe
  'cf8bde46-55fa-4030-bf12-6d5aac849474', -- Rolety
  '9593639d-c23b-4017-8cfe-ebff67565d0d', -- Strop/PUR/Wełna
  'b9c54fae-9f52-4bd0-8646-11e908cf61b3'  -- Elewacja
);

-- Update sort_order within groups for clean ordering
-- KAMAN_ENERGY
UPDATE public.scope_type_definitions SET sort_order = 0 WHERE id = '3ec19c85-9fdc-4dcd-8b5f-fd2f0914811e'; -- PC
UPDATE public.scope_type_definitions SET sort_order = 1 WHERE id = '66c4cf2e-0978-4ec8-b7c9-70274d56640a'; -- Kocioł na pellet
UPDATE public.scope_type_definitions SET sort_order = 2 WHERE id = '40b1039c-064e-41fa-bcc7-365b3a743007'; -- Zgazowanie drewna
UPDATE public.scope_type_definitions SET sort_order = 3 WHERE id = '373ff573-2e68-4057-aff2-005c7a8410fb'; -- PV
UPDATE public.scope_type_definitions SET sort_order = 4 WHERE id = 'a4d2b6da-e420-465f-a78b-296c348e850a'; -- Magazyn energii
UPDATE public.scope_type_definitions SET sort_order = 5 WHERE id = '9d6dd998-2c54-4f16-86bd-dce7e6f371c6'; -- Rekuperacja
UPDATE public.scope_type_definitions SET sort_order = 6 WHERE id = 'f59e07ba-0860-48bc-85e0-fe4a296cd638'; -- Klimatyzacja
-- KAMAN_NEST
UPDATE public.scope_type_definitions SET sort_order = 0 WHERE id = 'd3ded9cc-c4a2-4de0-a39b-2f9061393888'; -- Okna
UPDATE public.scope_type_definitions SET sort_order = 1 WHERE id = '22ee7424-0b23-43fa-b652-4bdd8c2d02e9'; -- Drzwi
UPDATE public.scope_type_definitions SET sort_order = 2 WHERE id = '7dd8f474-6fc9-4e8f-8300-f1d170857147'; -- Bramy garażowe
UPDATE public.scope_type_definitions SET sort_order = 3 WHERE id = 'b9c54fae-9f52-4bd0-8646-11e908cf61b3'; -- Elewacja
UPDATE public.scope_type_definitions SET sort_order = 4 WHERE id = '9593639d-c23b-4017-8cfe-ebff67565d0d'; -- Strop/PUR/Wełna
UPDATE public.scope_type_definitions SET sort_order = 5 WHERE id = 'cf8bde46-55fa-4030-bf12-6d5aac849474'; -- Rolety

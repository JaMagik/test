-- Add sort_order column to offers for drag-and-drop reordering
ALTER TABLE public.offers ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
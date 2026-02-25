
-- Add scope column to activities table
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'my';

-- Add check constraint for valid scope values
ALTER TABLE public.activities ADD CONSTRAINT activities_scope_check CHECK (scope IN ('my', 'company'));

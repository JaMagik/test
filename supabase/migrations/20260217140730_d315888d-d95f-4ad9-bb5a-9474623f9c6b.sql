
-- Add status and assigned_to to clients
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS assigned_to uuid;

-- Add category and label to files for attachment management
ALTER TABLE public.files 
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS label text;

-- Add VAT rate to deals for gross calculation
ALTER TABLE public.deals 
  ADD COLUMN IF NOT EXISTS vat_rate numeric DEFAULT 23;

-- Create index for faster client status queries
CREATE INDEX IF NOT EXISTS idx_clients_status ON public.clients(status);
CREATE INDEX IF NOT EXISTS idx_files_client_category ON public.files(client_id, category);

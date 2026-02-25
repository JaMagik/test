
-- Add new roles to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'telefonistka';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'handlowiec';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'specjalista_dotacji';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'umowy_faktury';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'koordynator_zamowien';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'ekipa_montazowa';

-- ==========================================
-- AUDITS (Audyt techniczny / wizja lokalna)
-- ==========================================
CREATE TABLE public.audits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  auditor_id UUID REFERENCES auth.users(id),
  scheduled_date DATE,
  completed_date DATE,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','scheduled','completed','cancelled')),
  building_type TEXT,
  building_area NUMERIC,
  heating_system_current TEXT,
  insulation_status TEXT,
  roof_type TEXT,
  electrical_capacity TEXT,
  notes TEXT,
  results JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.audits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD audits" ON public.audits FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_audits_updated_at BEFORE UPDATE ON public.audits
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ==========================================
-- PREFINANCING INFO (Dotacje / Prefinansowanie)
-- ==========================================
CREATE TABLE public.prefinancing_info (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  program_name TEXT NOT NULL DEFAULT 'Czyste Powietrze',
  application_number TEXT,
  application_date DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','rejected','disbursed','settled')),
  requested_amount NUMERIC,
  granted_amount NUMERIC,
  own_contribution NUMERIC,
  prefinancing_percent NUMERIC,
  bank_name TEXT,
  bank_account TEXT,
  notes TEXT,
  documents JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.prefinancing_info ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD prefinancing_info" ON public.prefinancing_info FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_prefinancing_info_updated_at BEFORE UPDATE ON public.prefinancing_info
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ==========================================
-- INVOICES (Faktury)
-- ==========================================
CREATE TABLE public.invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id),
  invoice_number TEXT,
  invoice_type TEXT NOT NULL DEFAULT 'proforma' CHECK (invoice_type IN ('proforma','advance','partial','final','correction')),
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  sale_date DATE,
  due_date DATE,
  payment_method TEXT DEFAULT 'przelew',
  net_amount NUMERIC NOT NULL DEFAULT 0,
  vat_rate NUMERIC DEFAULT 23,
  gross_amount NUMERIC NOT NULL DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','sent','paid','overdue','cancelled')),
  notes TEXT,
  items JSONB DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD invoices" ON public.invoices FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ==========================================
-- EVENTS (Zdarzenia / Kamienie milowe)
-- ==========================================
CREATE TABLE public.events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id UUID REFERENCES public.deals(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id),
  event_type TEXT NOT NULL DEFAULT 'milestone' CHECK (event_type IN ('milestone','status_change','payment','delivery','installation','handover','complaint','other')),
  title TEXT NOT NULL,
  description TEXT,
  event_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD events" ON public.events FOR ALL USING (true) WITH CHECK (true);

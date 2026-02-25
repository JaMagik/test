
-- Add client_type to clients
ALTER TABLE public.clients ADD COLUMN client_type text NOT NULL DEFAULT 'individual';

-- Contact phones (multiple per contact)
CREATE TABLE public.contact_phones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  phone text NOT NULL,
  label text DEFAULT 'główny',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.contact_phones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD contact_phones" ON public.contact_phones FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Contact emails (multiple per contact)
CREATE TABLE public.contact_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  email text NOT NULL,
  label text DEFAULT 'główny',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.contact_emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD contact_emails" ON public.contact_emails FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Products catalog
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'product',
  default_price numeric,
  description text,
  tags text[] DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD products" ON public.products FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Pipelines (multiple funnels)
CREATE TABLE public.pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sort_order integer DEFAULT 0,
  is_default boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD pipelines" ON public.pipelines FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Pipeline stages (editable per pipeline)
CREATE TABLE public.pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_id uuid NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer DEFAULT 0,
  color text DEFAULT '#3b82f6',
  is_win boolean DEFAULT false,
  is_loss boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pipeline_stages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD pipeline_stages" ON public.pipeline_stages FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Deal items (products on deals)
CREATE TABLE public.deal_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id),
  name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.deal_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD deal_items" ON public.deal_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Comments (on deals/projects/tickets)
CREATE TABLE public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL,
  created_by uuid,
  deal_id uuid REFERENCES public.deals(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  ticket_id uuid REFERENCES public.service_tickets(id) ON DELETE CASCADE,
  is_private boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth users can CRUD comments" ON public.comments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Reminders
CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  remind_at timestamptz NOT NULL,
  is_read boolean DEFAULT false,
  deal_id uuid REFERENCES public.deals(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  ticket_id uuid REFERENCES public.service_tickets(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own reminders" ON public.reminders FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Add pipeline references to deals
ALTER TABLE public.deals ADD COLUMN pipeline_id uuid REFERENCES public.pipelines(id);
ALTER TABLE public.deals ADD COLUMN pipeline_stage_id uuid REFERENCES public.pipeline_stages(id);

-- Insert default pipeline with stages
INSERT INTO public.pipelines (id, name, is_default, sort_order) VALUES 
  ('00000000-0000-0000-0000-000000000001', 'Główny lejek sprzedaży', true, 0);

INSERT INTO public.pipeline_stages (pipeline_id, name, sort_order, color, is_win, is_loss) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Nowy lead', 0, '#3b82f6', false, false),
  ('00000000-0000-0000-0000-000000000001', 'Kontakt', 1, '#06b6d4', false, false),
  ('00000000-0000-0000-0000-000000000001', 'Wizja lokalna', 2, '#8b5cf6', false, false),
  ('00000000-0000-0000-0000-000000000001', 'Oferta wysłana', 3, '#f59e0b', false, false),
  ('00000000-0000-0000-0000-000000000001', 'Negocjacje', 4, '#f97316', false, false),
  ('00000000-0000-0000-0000-000000000001', 'Wygrane teraz', 5, '#22c55e', true, false),
  ('00000000-0000-0000-0000-000000000001', 'Wygrane później', 6, '#eab308', true, false),
  ('00000000-0000-0000-0000-000000000001', 'Przegrane', 7, '#ef4444', false, true);

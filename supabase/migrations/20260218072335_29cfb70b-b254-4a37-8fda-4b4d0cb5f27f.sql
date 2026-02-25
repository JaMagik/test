-- Create public bucket for PDF templates
INSERT INTO storage.buckets (id, name, public) VALUES ('pdf-templates', 'pdf-templates', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access
CREATE POLICY "Public read access for pdf-templates"
ON storage.objects FOR SELECT
USING (bucket_id = 'pdf-templates');

-- Allow authenticated users to upload/manage
CREATE POLICY "Authenticated users can upload pdf-templates"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'pdf-templates' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update pdf-templates"
ON storage.objects FOR UPDATE
USING (bucket_id = 'pdf-templates' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete pdf-templates"
ON storage.objects FOR DELETE
USING (bucket_id = 'pdf-templates' AND auth.role() = 'authenticated');
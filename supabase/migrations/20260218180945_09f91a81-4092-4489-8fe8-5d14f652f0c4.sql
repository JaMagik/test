
-- Allow authenticated users to view all roles (already exists, but let's also allow admins OR when no admins exist yet to insert)
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;

CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin')
    OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
  );

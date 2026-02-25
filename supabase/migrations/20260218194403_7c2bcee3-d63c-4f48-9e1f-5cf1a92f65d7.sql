
-- Drop problematic policies
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;

-- Create a bootstrap check function (SECURITY DEFINER to avoid recursion)
CREATE OR REPLACE FUNCTION public.no_admin_exists()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
$$;

-- Admins can do everything, OR if no admin exists (bootstrap)
CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
USING (is_admin_direct(auth.uid()) OR no_admin_exists())
WITH CHECK (is_admin_direct(auth.uid()) OR no_admin_exists());

-- All authenticated users can view all roles (needed for UI)
CREATE POLICY "Authenticated users can view roles"
ON public.user_roles
FOR SELECT
USING (true);

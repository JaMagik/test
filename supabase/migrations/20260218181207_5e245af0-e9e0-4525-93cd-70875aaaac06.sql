
-- Create a security definer function specifically for user_roles that doesn't query user_roles itself
CREATE OR REPLACE FUNCTION public.is_admin_direct(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin'
  )
$$;

-- Fix the recursive policy
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;

-- Use security definer function to avoid recursion
CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  USING (
    public.is_admin_direct(auth.uid())
    OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
  )
  WITH CHECK (
    public.is_admin_direct(auth.uid())
    OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
  );

CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

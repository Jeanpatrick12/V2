-- Un avis demande un compte. À rejouer après supabase-schema.sql si besoin.
DROP POLICY IF EXISTS "avis_insert" ON public.avis;
CREATE POLICY "avis_insert" ON public.avis FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

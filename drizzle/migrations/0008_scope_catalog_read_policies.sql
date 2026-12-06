DROP POLICY IF EXISTS "piece skills readable" ON public.piece_skills;
CREATE POLICY "piece skills readable" ON public.piece_skills FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "pieces readable" ON public.pieces;
CREATE POLICY "pieces readable" ON public.pieces FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "skills readable" ON public.skills;
CREATE POLICY "skills readable" ON public.skills FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
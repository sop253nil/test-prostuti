ALTER POLICY "Students read their own study sessions" ON public.study_sessions USING ((select auth.uid()) = user_id);
ALTER POLICY "Students add their own study sessions" ON public.study_sessions WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Students delete their own study sessions" ON public.study_sessions USING ((select auth.uid()) = user_id);
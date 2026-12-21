ALTER POLICY "Students read own settings" ON public.user_settings USING ((select auth.uid()) = user_id);
ALTER POLICY "Students create own settings" ON public.user_settings WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Students change own settings" ON public.user_settings USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
DROP POLICY "Students read own profile photo" ON storage.objects;
CREATE POLICY "Students read own profile photo" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
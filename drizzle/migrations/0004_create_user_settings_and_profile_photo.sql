ALTER TABLE public.profiles ADD COLUMN photo_updated_at timestamptz;

CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  remind boolean NOT NULL DEFAULT true,
  remind_time time NOT NULL DEFAULT '20:00',
  streak_alert boolean NOT NULL DEFAULT true,
  social boolean NOT NULL DEFAULT true,
  quiet boolean NOT NULL DEFAULT false,
  quiet_from time NOT NULL DEFAULT '23:00',
  quiet_to time NOT NULL DEFAULT '06:00',
  show_name boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students read own settings" ON public.user_settings FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Students create own settings" ON public.user_settings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Students change own settings" ON public.user_settings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Students read own profile photo" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
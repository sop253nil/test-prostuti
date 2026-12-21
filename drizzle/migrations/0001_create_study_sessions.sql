CREATE TABLE public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 60),
  minutes integer NOT NULL CHECK (minutes BETWEEN 1 AND 600),
  studied_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX study_sessions_user_day_idx ON public.study_sessions (user_id, studied_on DESC, created_at DESC);

GRANT SELECT, INSERT, DELETE ON public.study_sessions TO authenticated;
GRANT ALL ON public.study_sessions TO service_role;

ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students read their own study sessions" ON public.study_sessions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Students add their own study sessions" ON public.study_sessions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Students delete their own study sessions" ON public.study_sessions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Totals for the dashboard statistics; runs as the caller, so row-level security still applies.
CREATE FUNCTION public.study_summary()
RETURNS json
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'total_minutes', (SELECT COALESCE(SUM(minutes), 0) FROM public.study_sessions WHERE user_id = auth.uid()),
    'session_count', (SELECT COUNT(*) FROM public.study_sessions WHERE user_id = auth.uid()),
    'days', (SELECT COALESCE(json_agg(d ORDER BY d.day DESC), '[]'::json) FROM (
      SELECT studied_on AS day, SUM(minutes)::int AS minutes
      FROM public.study_sessions
      WHERE user_id = auth.uid() AND studied_on > current_date - 400
      GROUP BY studied_on) d),
    'subjects', (SELECT COALESCE(json_agg(s ORDER BY s.minutes DESC), '[]'::json) FROM (
      SELECT subject, SUM(minutes)::int AS minutes
      FROM public.study_sessions
      WHERE user_id = auth.uid()
      GROUP BY subject) s)
  );
$$;
REVOKE ALL ON FUNCTION public.study_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.study_summary() TO authenticated, service_role;
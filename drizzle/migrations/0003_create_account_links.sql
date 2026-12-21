CREATE TABLE public.account_links (
  linked_user_id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('google', 'apple')),
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, provider)
);

GRANT SELECT ON public.account_links TO authenticated;
GRANT ALL ON public.account_links TO service_role;

ALTER TABLE public.account_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students read their own linked accounts"
  ON public.account_links FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));
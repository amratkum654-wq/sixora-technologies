ALTER TABLE public.idea_submissions
  DROP CONSTRAINT IF EXISTS idea_submissions_category_check;

ALTER TABLE public.idea_submissions
  ADD CONSTRAINT idea_submissions_category_check
  CHECK (category IN (
    'Website',
    'Mobile App',
    'AI / Automation',
    'Design',
    'New Service',
    'General Feedback',
    'Something Else'
  ));

CREATE OR REPLACE FUNCTION public.submit_idea(
  p_name text,
  p_email text,
  p_category text,
  p_thought text,
  p_honeypot text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_headers jsonb;
  v_ip text;
  v_fingerprint text;
  v_limit public.idea_submission_rate_limits;
  v_id uuid;
  v_name text;
  v_email text;
BEGIN
  IF COALESCE(p_honeypot, '') <> '' THEN
    RAISE EXCEPTION 'Submission rejected';
  END IF;

  IF p_category IS NULL OR p_category NOT IN (
    'Website','Mobile App','AI / Automation','Design','New Service','General Feedback','Something Else'
  ) THEN
    RAISE EXCEPTION 'Invalid idea category';
  END IF;

  IF p_thought IS NULL
     OR pg_catalog.length(pg_catalog.btrim(p_thought)) < 10
     OR pg_catalog.length(p_thought) > 3000 THEN
    RAISE EXCEPTION 'Thought must be between 10 and 3000 characters';
  END IF;

  IF p_name IS NOT NULL AND pg_catalog.length(p_name) > 120 THEN
    RAISE EXCEPTION 'Invalid name';
  END IF;

  IF p_email IS NOT NULL
     AND pg_catalog.length(pg_catalog.btrim(p_email)) > 0
     AND (pg_catalog.length(p_email) > 320
          OR p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;

  IF p_email IS NOT NULL AND pg_catalog.length(p_email) > 320 THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;

  v_name := CASE
    WHEN pg_catalog.btrim(COALESCE(p_name, '')) = '' THEN NULL
    ELSE pg_catalog.btrim(p_name)
  END;
  v_email := CASE
    WHEN pg_catalog.btrim(COALESCE(p_email, '')) = '' THEN NULL
    ELSE pg_catalog.lower(pg_catalog.btrim(p_email))
  END;

  BEGIN
    v_headers := COALESCE(pg_catalog.current_setting('request.headers', true), '{}')::jsonb;
  EXCEPTION WHEN others THEN
    v_headers := '{}'::jsonb;
  END;

  v_ip := COALESCE(v_headers->>'x-forwarded-for', v_headers->>'x-real-ip', 'unknown');
  v_ip := pg_catalog.split_part(v_ip, ',', 1);
  v_fingerprint := pg_catalog.md5(v_ip);

  SELECT * INTO v_limit
  FROM public.idea_submission_rate_limits
  WHERE fingerprint = v_fingerprint
  FOR UPDATE;

  IF v_limit.fingerprint IS NULL THEN
    INSERT INTO public.idea_submission_rate_limits(fingerprint, window_start, submission_count)
    VALUES (v_fingerprint, pg_catalog.now(), 1);
  ELSIF v_limit.window_start < pg_catalog.now() - interval '1 hour' THEN
    UPDATE public.idea_submission_rate_limits
    SET window_start = pg_catalog.now(), submission_count = 1
    WHERE fingerprint = v_fingerprint;
  ELSIF v_limit.submission_count >= 5 THEN
    RAISE EXCEPTION 'Too many submissions. Please try again later';
  ELSE
    UPDATE public.idea_submission_rate_limits
    SET submission_count = submission_count + 1
    WHERE fingerprint = v_fingerprint;
  END IF;

  INSERT INTO public.idea_submissions(name, email, category, thought)
  VALUES (v_name, v_email, p_category, pg_catalog.btrim(p_thought))
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_founder_ideas(
  p_offset integer DEFAULT 0,
  p_limit integer DEFAULT 25
)
RETURNS TABLE(
  id uuid,
  name text,
  email text,
  category text,
  thought text,
  reviewed boolean,
  reviewed_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT sixora_private.is_founder() THEN
    RAISE EXCEPTION 'Founder authorization required';
  END IF;

  RETURN QUERY
  SELECT i.id, i.name, i.email, i.category, i.thought, i.reviewed, i.reviewed_at, i.created_at
  FROM public.idea_submissions AS i
  ORDER BY i.created_at DESC
  OFFSET pg_catalog.greatest(p_offset, 0)
  LIMIT pg_catalog.least(pg_catalog.greatest(p_limit, 1), 100);
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_idea_reviewed(p_idea_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT sixora_private.is_founder() THEN
    RAISE EXCEPTION 'Founder authorization required';
  END IF;

  UPDATE public.idea_submissions
  SET reviewed = true,
      reviewed_at = pg_catalog.now(),
      reviewed_by = auth.uid()
  WHERE id = p_idea_id;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_idea(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_idea(text, text, text, text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.list_founder_ideas(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_founder_ideas(integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_idea_reviewed(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_idea_reviewed(uuid) TO authenticated;

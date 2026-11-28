CREATE TABLE public.idea_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text CHECK (name IS NULL OR length(btrim(name)) BETWEEN 1 AND 120),
  email text CHECK (email IS NULL OR (length(email) <= 320 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  category text NOT NULL CHECK (category IN (
    'Website',
    'Mobile App',
    'AI / Automation',
    'Design',
    'New Service',
    'General Feedback',
    'Something Else'
  )),
  thought text NOT NULL CHECK (length(btrim(thought)) BETWEEN 10 AND 3000),
  reviewed boolean NOT NULL DEFAULT false,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.idea_submission_rate_limits (
  fingerprint text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  submission_count integer NOT NULL CHECK (submission_count >= 0)
);

ALTER TABLE public.idea_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idea_submission_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.idea_submissions, public.idea_submission_rate_limits
FROM PUBLIC, anon, authenticated;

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
SET search_path = public
AS $$
DECLARE
  v_headers jsonb;
  v_ip text;
  v_fingerprint text;
  v_limit public.idea_submission_rate_limits;
  v_id uuid;
BEGIN
  IF coalesce(p_honeypot, '') <> '' THEN
    RAISE EXCEPTION 'Submission rejected';
  END IF;

  IF p_category IS NULL OR p_category NOT IN (
    'Website','Mobile App','AI / Automation','Design','New Service','General Feedback','Something Else'
  ) THEN
    RAISE EXCEPTION 'Invalid idea category';
  END IF;

  IF p_thought IS NULL OR length(btrim(p_thought)) < 10 OR length(p_thought) > 3000 THEN
    RAISE EXCEPTION 'Thought must be between 10 and 3000 characters';
  END IF;

  IF p_name IS NOT NULL AND (length(btrim(p_name)) < 1 OR length(p_name) > 120) THEN
    RAISE EXCEPTION 'Invalid name';
  END IF;

  IF p_email IS NOT NULL AND (length(p_email) > 320 OR p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;

  BEGIN
    v_headers := coalesce(current_setting('request.headers', true), '{}')::jsonb;
  EXCEPTION WHEN others THEN
    v_headers := '{}'::jsonb;
  END;
  v_ip := coalesce(v_headers->>'x-forwarded-for', v_headers->>'x-real-ip', 'unknown');
  v_ip := split_part(v_ip, ',', 1);
  v_fingerprint := md5(v_ip);

  SELECT * INTO v_limit
  FROM public.idea_submission_rate_limits
  WHERE fingerprint = v_fingerprint
  FOR UPDATE;

  IF v_limit.fingerprint IS NULL THEN
    INSERT INTO public.idea_submission_rate_limits(fingerprint, window_start, submission_count)
    VALUES (v_fingerprint, now(), 1);
  ELSIF v_limit.window_start < now() - interval '1 hour' THEN
    UPDATE public.idea_submission_rate_limits
    SET window_start = now(), submission_count = 1
    WHERE fingerprint = v_fingerprint;
  ELSIF v_limit.submission_count >= 5 THEN
    RAISE EXCEPTION 'Too many submissions. Please try again later';
  ELSE
    UPDATE public.idea_submission_rate_limits
    SET submission_count = submission_count + 1
    WHERE fingerprint = v_fingerprint;
  END IF;

  INSERT INTO public.idea_submissions(name, email, category, thought)
  VALUES (
    nullif(btrim(p_name), ''),
    nullif(lower(btrim(p_email)), ''),
    p_category,
    btrim(p_thought)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_idea(text, text, text, text, text)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_idea(text, text, text, text, text)
TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.list_founder_ideas(p_offset integer DEFAULT 0, p_limit integer DEFAULT 25)
RETURNS TABLE (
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
SET search_path = public
AS $$
BEGIN
  IF NOT sixora_private.is_founder() THEN
    RAISE EXCEPTION 'Founder authorization required';
  END IF;

  RETURN QUERY
  SELECT i.id, i.name, i.email, i.category, i.thought, i.reviewed, i.reviewed_at, i.created_at
  FROM public.idea_submissions i
  ORDER BY i.created_at DESC
  OFFSET greatest(p_offset, 0)
  LIMIT least(greatest(p_limit, 1), 100);
END;
$$;

REVOKE ALL ON FUNCTION public.list_founder_ideas(integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_founder_ideas(integer, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_idea_reviewed(p_idea_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT sixora_private.is_founder() THEN
    RAISE EXCEPTION 'Founder authorization required';
  END IF;

  UPDATE public.idea_submissions
  SET reviewed = true,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  WHERE id = p_idea_id;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_idea_reviewed(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_idea_reviewed(uuid) TO authenticated;

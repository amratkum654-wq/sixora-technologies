CREATE SCHEMA IF NOT EXISTS sixora_private;
REVOKE ALL ON SCHEMA sixora_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA sixora_private TO authenticated;

REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

CREATE SEQUENCE public.six_order_number_seq START WITH 1001;
CREATE SEQUENCE public.six_support_ticket_number_seq START WITH 1001;
REVOKE ALL ON SEQUENCE public.six_order_number_seq, public.six_support_ticket_number_seq
FROM PUBLIC, anon, authenticated;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (length(email) <= 320),
  full_name text CHECK (full_name IS NULL OR length(full_name) BETWEEN 1 AND 120),
  phone text CHECK (phone IS NULL OR length(phone) <= 40),
  country text CHECK (country IS NULL OR length(country) <= 100),
  city text CHECK (city IS NULL OR length(city) <= 100),
  avatar_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.founder_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 120),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 120),
  service_category text NOT NULL CHECK (service_category IN (
    'Website Development',
    'Mobile App Development',
    'Graphic Designing',
    'Video Editing',
    'Bot Development',
    'AI & Automation',
    'UI/UX Design',
    'Custom Software',
    'Other / I Have a New Idea'
  )),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 20 AND 3000),
  requirements text NOT NULL CHECK (length(btrim(requirements)) BETWEEN 10 AND 5000),
  reference_url text CHECK (
    reference_url IS NULL
    OR (
      length(reference_url) <= 2048
      AND reference_url ~* '^https?://'
    )
  ),
  budget_range text NOT NULL CHECK (budget_range IN (
    'Under $500',
    '$500–$1,500',
    '$1,500–$5,000',
    '$5,000–$10,000',
    '$10,000+',
    'Need guidance'
  )),
  deadline date NOT NULL,
  priority text NOT NULL CHECK (priority IN ('Low', 'Normal', 'High', 'Urgent')),
  other_idea text CHECK (other_idea IS NULL OR length(other_idea) <= 3000),
  status text NOT NULL DEFAULT 'New Request' CHECK (status IN (
    'New Request',
    'Under Review',
    'Need More Information',
    'Quotation Sent',
    'Awaiting Approval',
    'In Progress',
    'Review/Revision',
    'Completed',
    'Cancelled'
  )),
  assigned_founder_id uuid REFERENCES public.founder_members(user_id) ON DELETE SET NULL,
  quotation_amount numeric(12, 2) CHECK (quotation_amount IS NULL OR quotation_amount >= 0),
  quotation_currency text CHECK (
    quotation_currency IS NULL OR quotation_currency ~ '^[A-Z]{3}$'
  ),
  quotation_details text CHECK (quotation_details IS NULL OR length(quotation_details) <= 5000),
  expected_completion_date date,
  quotation_response text CHECK (quotation_response IN ('Accepted', 'Declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, customer_id),
  CHECK (
    (service_category = 'Other / I Have a New Idea'
      AND other_idea IS NOT NULL
      AND length(btrim(other_idea)) BETWEEN 10 AND 3000)
    OR
    (service_category <> 'Other / I Have a New Idea'
      AND (other_idea IS NULL OR length(other_idea) <= 3000))
  ),
  CHECK (
    (quotation_amount IS NULL AND quotation_currency IS NULL)
    OR (quotation_amount IS NOT NULL AND quotation_currency IS NOT NULL)
  )
);

CREATE TABLE public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  old_status text CHECK (old_status IS NULL OR old_status IN (
    'New Request',
    'Under Review',
    'Need More Information',
    'Quotation Sent',
    'Awaiting Approval',
    'In Progress',
    'Review/Revision',
    'Completed',
    'Cancelled'
  )),
  new_status text NOT NULL CHECK (new_status IN (
    'New Request',
    'Under Review',
    'Need More Information',
    'Quotation Sent',
    'Awaiting Approval',
    'In Progress',
    'Review/Revision',
    'Completed',
    'Cancelled'
  )),
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.order_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  customer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  storage_path text NOT NULL UNIQUE,
  original_filename text NOT NULL CHECK (length(btrim(original_filename)) BETWEEN 1 AND 255),
  content_type text NOT NULL CHECK (content_type IN (
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4',
    'video/webm'
  )),
  size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 26214400),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (order_id, customer_id)
    REFERENCES public.orders(id, customer_id) ON DELETE CASCADE
);

CREATE TABLE public.order_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 1000),
  notification_type text NOT NULL CHECK (notification_type IN (
    'order_created',
    'status_changed',
    'quotation_received',
    'message_received',
    'support_reply'
  )),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  subject text NOT NULL CHECK (length(btrim(subject)) BETWEEN 3 AND 160),
  topic text NOT NULL CHECK (topic IN (
    'General Inquiry',
    'Report a Problem',
    'Order Assistance'
  )),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN (
    'Open',
    'In Progress',
    'Waiting for Customer',
    'Resolved',
    'Closed'
  )),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX profiles_email_idx ON public.profiles (email);
CREATE INDEX founder_members_active_idx ON public.founder_members (active) WHERE active;
CREATE INDEX orders_customer_created_idx ON public.orders (customer_id, created_at DESC);
CREATE INDEX orders_status_created_idx ON public.orders (status, created_at DESC);
CREATE INDEX orders_assigned_founder_created_idx ON public.orders (assigned_founder_id, created_at DESC);
CREATE INDEX order_status_history_order_created_idx ON public.order_status_history (order_id, created_at);
CREATE INDEX order_attachments_order_created_idx ON public.order_attachments (order_id, created_at);
CREATE INDEX order_messages_order_created_idx ON public.order_messages (order_id, created_at);
CREATE INDEX order_messages_unread_idx ON public.order_messages (order_id, read_at) WHERE read_at IS NULL;
CREATE INDEX notifications_user_created_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX notifications_user_unread_idx ON public.notifications (user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX support_tickets_customer_created_idx ON public.support_tickets (customer_id, created_at DESC);
CREATE INDEX support_tickets_status_created_idx ON public.support_tickets (status, created_at DESC);
CREATE INDEX support_messages_ticket_created_idx ON public.support_messages (ticket_id, created_at);

CREATE FUNCTION sixora_private.is_founder()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.founder_members AS fm
    WHERE fm.user_id = auth.uid()
      AND fm.active
  );
$function$;
REVOKE ALL ON FUNCTION sixora_private.is_founder() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sixora_private.is_founder() TO authenticated;

CREATE FUNCTION sixora_private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION sixora_private.validate_profile_avatar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  IF NEW.avatar_path IS NOT NULL
     AND NEW.avatar_path !~ (
       '^' || NEW.id::text ||
       '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
     ) THEN
    RAISE EXCEPTION 'Profile image path is invalid' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.validate_profile_avatar() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_validate_avatar
BEFORE INSERT OR UPDATE OF avatar_path ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION sixora_private.validate_profile_avatar();

CREATE FUNCTION sixora_private.sync_profile_from_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, country, city)
  VALUES (
    NEW.id,
    NEW.email,
    NULLIF(LEFT(BTRIM(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), 120), ''),
    NULLIF(LEFT(BTRIM(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), 40), ''),
    NULLIF(LEFT(BTRIM(COALESCE(NEW.raw_user_meta_data ->> 'country', '')), 100), ''),
    NULLIF(LEFT(BTRIM(COALESCE(NEW.raw_user_meta_data ->> 'city', '')), 100), '')
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.sync_profile_from_auth_user() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_profile_sync
AFTER INSERT OR UPDATE OF email ON auth.users
FOR EACH ROW
EXECUTE FUNCTION sixora_private.sync_profile_from_auth_user();

CREATE FUNCTION sixora_private.assign_order_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.order_number := 'SIX-' || nextval('public.six_order_number_seq'::regclass)::text;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.assign_order_number() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER orders_assign_number
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION sixora_private.assign_order_number();

CREATE FUNCTION sixora_private.validate_order_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.deadline < current_date THEN
    RAISE EXCEPTION 'The project deadline must be today or later' USING ERRCODE = '22023';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.deadline IS DISTINCT FROM OLD.deadline AND NEW.deadline < current_date THEN
      RAISE EXCEPTION 'The project deadline must be today or later' USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.validate_order_fields() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER orders_validate_fields
BEFORE INSERT OR UPDATE OF deadline ON public.orders
FOR EACH ROW
EXECUTE FUNCTION sixora_private.validate_order_fields();

CREATE FUNCTION sixora_private.assign_ticket_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.ticket_number := 'SIX-S-' || nextval('public.six_support_ticket_number_seq'::regclass)::text;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.assign_ticket_number() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER support_tickets_assign_number
BEFORE INSERT ON public.support_tickets
FOR EACH ROW
EXECUTE FUNCTION sixora_private.assign_ticket_number();

CREATE FUNCTION sixora_private.update_order_history_and_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  notification_kind text;
  notification_title text;
  notification_body text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.order_status_history (order_id, old_status, new_status, changed_by, note)
    VALUES (NEW.id, NULL, NEW.status, auth.uid(), 'Project request submitted.');

    INSERT INTO public.notifications (user_id, order_id, title, body, notification_type)
    VALUES (
      NEW.customer_id,
      NEW.id,
      'Project request received',
      'Your project request ' || NEW.order_number || ' has been received.',
      'order_created'
    );

    INSERT INTO public.notifications (user_id, order_id, title, body, notification_type)
    SELECT fm.user_id, NEW.id, 'New project request', NEW.order_number || ' is ready for review.', 'order_created'
    FROM public.founder_members AS fm
    WHERE fm.active;

    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.order_status_history (order_id, old_status, new_status, changed_by, note)
    VALUES (NEW.id, OLD.status, NEW.status, auth.uid(), 'Order status updated.');

    IF NEW.status = 'Awaiting Approval' AND NEW.quotation_amount IS NOT NULL THEN
      notification_kind := 'quotation_received';
      notification_title := 'Quotation ready';
      notification_body := 'A quotation is ready for ' || NEW.order_number || '.';
    ELSE
      notification_kind := 'status_changed';
      notification_title := 'Project status updated';
      notification_body := NEW.order_number || ' is now ' || NEW.status || '.';
    END IF;

    INSERT INTO public.notifications (user_id, order_id, title, body, notification_type)
    VALUES (NEW.customer_id, NEW.id, notification_title, notification_body, notification_kind);
  ELSIF NEW.quotation_amount IS DISTINCT FROM OLD.quotation_amount
     OR NEW.quotation_details IS DISTINCT FROM OLD.quotation_details THEN
    INSERT INTO public.notifications (user_id, order_id, title, body, notification_type)
    VALUES (
      NEW.customer_id,
      NEW.id,
      'Quotation updated',
      'The quotation for ' || NEW.order_number || ' has been updated.',
      'quotation_received'
    );
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.update_order_history_and_notifications() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER orders_history_and_notifications
AFTER INSERT OR UPDATE OF status, quotation_amount, quotation_details ON public.orders
FOR EACH ROW
EXECUTE FUNCTION sixora_private.update_order_history_and_notifications();

CREATE FUNCTION sixora_private.notify_order_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  order_customer_id uuid;
BEGIN
  SELECT o.customer_id INTO order_customer_id
  FROM public.orders AS o
  WHERE o.id = NEW.order_id;

  IF NEW.sender_id = order_customer_id THEN
    INSERT INTO public.notifications (user_id, order_id, title, body, notification_type)
    SELECT fm.user_id, NEW.order_id, 'New project message', 'A customer sent a project message.', 'message_received'
    FROM public.founder_members AS fm
    WHERE fm.active;
  ELSE
    INSERT INTO public.notifications (user_id, order_id, title, body, notification_type)
    VALUES (order_customer_id, NEW.order_id, 'New project message', 'A founder sent a project message.', 'message_received');
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.notify_order_message() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER order_messages_notify
AFTER INSERT ON public.order_messages
FOR EACH ROW
EXECUTE FUNCTION sixora_private.notify_order_message();

CREATE FUNCTION sixora_private.notify_support_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  ticket_customer_id uuid;
BEGIN
  SELECT t.customer_id INTO ticket_customer_id
  FROM public.support_tickets AS t
  WHERE t.id = NEW.ticket_id;

  IF NEW.sender_id = ticket_customer_id THEN
    INSERT INTO public.notifications (user_id, title, body, notification_type)
    SELECT fm.user_id, 'New support request', 'A customer sent a support message.', 'support_reply'
    FROM public.founder_members AS fm
    WHERE fm.active;
  ELSE
    INSERT INTO public.notifications (user_id, title, body, notification_type)
    VALUES (ticket_customer_id, 'Support replied', 'A founder replied to your support ticket.', 'support_reply');
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.notify_support_message() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER support_messages_notify
AFTER INSERT ON public.support_messages
FOR EACH ROW
EXECUTE FUNCTION sixora_private.notify_support_message();

CREATE FUNCTION public.search_my_orders(
  p_query text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_sort text DEFAULT 'newest',
  p_offset integer DEFAULT 0,
  p_limit integer DEFAULT 25
)
RETURNS SETOF public.orders
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT o.*
  FROM public.orders AS o
  WHERE o.customer_id = auth.uid()
    AND (p_status IS NULL OR o.status = p_status)
    AND (
      NULLIF(BTRIM(p_query), '') IS NULL
      OR o.order_number ILIKE '%' || BTRIM(p_query) || '%'
      OR o.title ILIKE '%' || BTRIM(p_query) || '%'
      OR o.service_category ILIKE '%' || BTRIM(p_query) || '%'
    )
  ORDER BY
    CASE WHEN p_sort = 'oldest' THEN o.created_at END ASC NULLS LAST,
    CASE WHEN p_sort <> 'oldest' THEN o.created_at END DESC NULLS LAST,
    o.id DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 25), 1), 50)
  OFFSET LEAST(GREATEST(COALESCE(p_offset, 0), 0), 100000);
$function$;
REVOKE ALL ON FUNCTION public.search_my_orders(text, text, text, integer, integer)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_my_orders(text, text, text, integer, integer) TO authenticated;

CREATE FUNCTION public.respond_to_quote(p_order_id uuid, p_response text)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  updated_order public.orders;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF p_response IS NULL OR p_response NOT IN ('Accepted', 'Declined') THEN
    RAISE EXCEPTION 'Invalid quotation response' USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders AS o
  SET quotation_response = p_response,
      status = CASE WHEN p_response = 'Accepted' THEN 'In Progress' ELSE 'Cancelled' END
  WHERE o.id = p_order_id
    AND o.customer_id = current_user_id
    AND o.status = 'Awaiting Approval'
    AND o.quotation_amount IS NOT NULL
    AND o.quotation_response IS NULL
  RETURNING o.* INTO updated_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No pending quotation was found for this account' USING ERRCODE = 'P0002';
  END IF;

  RETURN updated_order;
END;
$function$;
REVOKE ALL ON FUNCTION public.respond_to_quote(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_quote(uuid, text) TO authenticated;

CREATE FUNCTION public.create_support_ticket(p_subject text, p_topic text, p_message text)
RETURNS TABLE (id uuid, ticket_number text, status text, created_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  created_ticket public.support_tickets;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required' USING ERRCODE = '28000';
  END IF;

  IF length(btrim(COALESCE(p_subject, ''))) NOT BETWEEN 3 AND 160
     OR p_topic IS NULL
     OR p_topic NOT IN ('General Inquiry', 'Report a Problem', 'Order Assistance')
     OR length(btrim(COALESCE(p_message, ''))) NOT BETWEEN 10 AND 5000 THEN
    RAISE EXCEPTION 'Support request is invalid' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.support_tickets (customer_id, subject, topic)
  VALUES (current_user_id, btrim(p_subject), p_topic)
  RETURNING * INTO created_ticket;

  INSERT INTO public.support_messages (ticket_id, sender_id, body)
  VALUES (created_ticket.id, current_user_id, btrim(p_message));

  RETURN QUERY
  SELECT created_ticket.id, created_ticket.ticket_number, created_ticket.status, created_ticket.created_at;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_support_ticket(text, text, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_support_ticket(text, text, text) TO authenticated;

CREATE FUNCTION public.founder_customer_directory()
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  phone text,
  country text,
  city text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
  IF NOT sixora_private.is_founder() THEN
    RAISE EXCEPTION 'Founder access is required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT p.id, p.email, p.full_name, p.phone, p.country, p.city, p.created_at
  FROM public.profiles AS p
  ORDER BY p.created_at DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.founder_customer_directory() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.founder_customer_directory() TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.profiles,
  public.founder_members,
  public.orders,
  public.order_status_history,
  public.order_attachments,
  public.order_messages,
  public.notifications,
  public.support_tickets,
  public.support_messages
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.profiles, public.founder_members TO authenticated;
GRANT UPDATE (full_name, phone, country, city, avatar_path) ON public.profiles TO authenticated;
GRANT SELECT ON public.orders TO authenticated;
GRANT INSERT (
  title, service_category, description, requirements, reference_url,
  budget_range, deadline, priority, other_idea
) ON public.orders TO authenticated;
GRANT UPDATE (
  status, assigned_founder_id, quotation_amount, quotation_currency,
  quotation_details, expected_completion_date
) ON public.orders TO authenticated;
GRANT SELECT ON public.order_status_history, public.order_attachments TO authenticated;
GRANT INSERT (
  order_id, storage_path, original_filename, content_type, size_bytes
) ON public.order_attachments TO authenticated;
GRANT SELECT ON public.order_messages TO authenticated;
GRANT INSERT (order_id, body) ON public.order_messages TO authenticated;
GRANT UPDATE (read_at) ON public.order_messages TO authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT SELECT ON public.support_tickets, public.support_messages TO authenticated;
GRANT INSERT (ticket_id, body) ON public.support_messages TO authenticated;
GRANT UPDATE (status) ON public.support_tickets TO authenticated;

CREATE POLICY profiles_select_owner_or_founder
ON public.profiles FOR SELECT TO authenticated
USING (id = (SELECT auth.uid()) OR sixora_private.is_founder());

CREATE POLICY profiles_update_owner
ON public.profiles FOR UPDATE TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY founders_select_active_founders
ON public.founder_members FOR SELECT TO authenticated
USING (sixora_private.is_founder());

CREATE POLICY orders_select_owner_or_founder
ON public.orders FOR SELECT TO authenticated
USING (customer_id = (SELECT auth.uid()) OR sixora_private.is_founder());

CREATE POLICY orders_insert_owner
ON public.orders FOR INSERT TO authenticated
WITH CHECK (customer_id = (SELECT auth.uid()) AND status = 'New Request');

CREATE POLICY orders_update_founder
ON public.orders FOR UPDATE TO authenticated
USING (sixora_private.is_founder())
WITH CHECK (sixora_private.is_founder());

CREATE POLICY order_status_history_select_participant
ON public.order_status_history FOR SELECT TO authenticated
USING (
  sixora_private.is_founder()
  OR EXISTS (
    SELECT 1 FROM public.orders AS o
    WHERE o.id = order_status_history.order_id
      AND o.customer_id = (SELECT auth.uid())
  )
);

CREATE POLICY order_attachments_select_participant
ON public.order_attachments FOR SELECT TO authenticated
USING (
  customer_id = (SELECT auth.uid())
  OR sixora_private.is_founder()
);

CREATE POLICY order_attachments_insert_owner
ON public.order_attachments FOR INSERT TO authenticated
WITH CHECK (
  customer_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.orders AS o
    WHERE o.id = order_attachments.order_id
      AND o.customer_id = (SELECT auth.uid())
  )
);

CREATE POLICY order_messages_select_participant
ON public.order_messages FOR SELECT TO authenticated
USING (
  sixora_private.is_founder()
  OR EXISTS (
    SELECT 1 FROM public.orders AS o
    WHERE o.id = order_messages.order_id
      AND o.customer_id = (SELECT auth.uid())
  )
);

CREATE POLICY order_messages_insert_participant
ON public.order_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = (SELECT auth.uid())
  AND (
    sixora_private.is_founder()
    OR EXISTS (
      SELECT 1 FROM public.orders AS o
      WHERE o.id = order_messages.order_id
        AND o.customer_id = (SELECT auth.uid())
    )
  )
);

CREATE POLICY order_messages_update_recipient
ON public.order_messages FOR UPDATE TO authenticated
USING (
  sender_id <> (SELECT auth.uid())
  AND (
    sixora_private.is_founder()
    OR EXISTS (
      SELECT 1 FROM public.orders AS o
      WHERE o.id = order_messages.order_id
        AND o.customer_id = (SELECT auth.uid())
    )
  )
)
WITH CHECK (
  sender_id <> (SELECT auth.uid())
  AND read_at IS NOT NULL
);

CREATE POLICY notifications_select_recipient
ON public.notifications FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY notifications_update_recipient
ON public.notifications FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()) AND read_at IS NOT NULL);

CREATE POLICY support_tickets_select_owner_or_founder
ON public.support_tickets FOR SELECT TO authenticated
USING (customer_id = (SELECT auth.uid()) OR sixora_private.is_founder());

CREATE POLICY support_tickets_update_founder
ON public.support_tickets FOR UPDATE TO authenticated
USING (sixora_private.is_founder())
WITH CHECK (sixora_private.is_founder());

CREATE POLICY support_messages_select_participant
ON public.support_messages FOR SELECT TO authenticated
USING (
  sixora_private.is_founder()
  OR EXISTS (
    SELECT 1 FROM public.support_tickets AS t
    WHERE t.id = support_messages.ticket_id
      AND t.customer_id = (SELECT auth.uid())
  )
);

CREATE POLICY support_messages_insert_participant
ON public.support_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = (SELECT auth.uid())
  AND (
    sixora_private.is_founder()
    OR EXISTS (
      SELECT 1 FROM public.support_tickets AS t
      WHERE t.id = support_messages.ticket_id
        AND t.customer_id = (SELECT auth.uid())
    )
  )
);

CREATE TRIGGER profiles_set_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION sixora_private.set_updated_at();

CREATE TRIGGER orders_set_updated_at
BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION sixora_private.set_updated_at();

CREATE TRIGGER support_tickets_set_updated_at
BEFORE UPDATE ON public.support_tickets
FOR EACH ROW EXECUTE FUNCTION sixora_private.set_updated_at();

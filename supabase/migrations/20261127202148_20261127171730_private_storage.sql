CREATE OR REPLACE FUNCTION sixora_private.storage_order_id(p_name text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog
AS $function$
DECLARE
  path_parts text[];
BEGIN
  IF p_name IS NULL THEN
    RETURN NULL;
  END IF;

  path_parts := string_to_array(p_name, '/');

  IF cardinality(path_parts) <> 3
     OR path_parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     OR path_parts[2] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     OR path_parts[3] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf|doc|docx|mp4|webm)$' THEN
    RETURN NULL;
  END IF;

  RETURN path_parts[2]::uuid;
END;
$function$;
REVOKE ALL ON FUNCTION sixora_private.storage_order_id(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION sixora_private.storage_order_id(text) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-attachments',
  'project-attachments',
  false,
  26214400,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4',
    'video/webm'
  ]
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-avatars',
  'profile-avatars',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY project_attachments_read_participant
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'project-attachments'
  AND (
    (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      AND EXISTS (
        SELECT 1
        FROM public.order_attachments AS a
        WHERE a.storage_path = storage.objects.name
          AND a.customer_id = (SELECT auth.uid())
      )
    )
    OR (
      sixora_private.is_founder()
      AND EXISTS (
        SELECT 1
        FROM public.order_attachments AS a
        WHERE a.storage_path = storage.objects.name
      )
    )
  )
);

CREATE POLICY project_attachments_upload_owner
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'project-attachments'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1
    FROM public.orders AS o
    WHERE o.id = sixora_private.storage_order_id(storage.objects.name)
      AND o.customer_id = (SELECT auth.uid())
  )
);

CREATE POLICY project_attachments_delete_owner
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'project-attachments'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND EXISTS (
    SELECT 1
    FROM public.orders AS o
    WHERE o.id = sixora_private.storage_order_id(storage.objects.name)
      AND o.customer_id = (SELECT auth.uid())
  )
);

CREATE POLICY profile_avatars_read_participant
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'profile-avatars'
  AND (
    (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      AND EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = (SELECT auth.uid())
          AND p.avatar_path = storage.objects.name
      )
    )
    OR (
      sixora_private.is_founder()
      AND EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.avatar_path = storage.objects.name
      )
    )
  )
);

CREATE POLICY profile_avatars_upload_owner
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'profile-avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND name ~ (
    '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  )
);

CREATE POLICY profile_avatars_delete_owner
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'profile-avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

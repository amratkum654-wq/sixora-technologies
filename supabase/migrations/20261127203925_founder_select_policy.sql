DROP POLICY founder_members_select_order_assignee
ON public.founder_members;

DROP POLICY founders_select_active_founders
ON public.founder_members;

CREATE POLICY founder_members_select_authorized
ON public.founder_members
FOR SELECT
TO authenticated
USING (
  sixora_private.is_founder()
  OR (
    active
    AND EXISTS (
      SELECT 1
      FROM public.orders AS assigned_order
      WHERE assigned_order.assigned_founder_id = founder_members.user_id
        AND assigned_order.customer_id = (SELECT auth.uid())
    )
  )
);

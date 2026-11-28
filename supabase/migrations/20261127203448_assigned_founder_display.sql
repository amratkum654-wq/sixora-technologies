CREATE POLICY founder_members_select_order_assignee
ON public.founder_members
FOR SELECT
TO authenticated
USING (
  active
  AND EXISTS (
    SELECT 1
    FROM public.orders AS assigned_order
    WHERE assigned_order.assigned_founder_id = founder_members.user_id
      AND assigned_order.customer_id = auth.uid()
  )
);

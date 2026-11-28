CREATE INDEX notifications_order_id_idx
ON public.notifications (order_id);

CREATE INDEX order_attachments_customer_id_idx
ON public.order_attachments (customer_id);

CREATE INDEX order_attachments_order_customer_idx
ON public.order_attachments (order_id, customer_id);

CREATE INDEX order_messages_sender_id_idx
ON public.order_messages (sender_id);

CREATE INDEX order_status_history_changed_by_idx
ON public.order_status_history (changed_by);

CREATE INDEX support_messages_sender_id_idx
ON public.support_messages (sender_id);

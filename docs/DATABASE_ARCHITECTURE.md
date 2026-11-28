# Database architecture

Public ideas are stored only in `idea_submissions`. Submissions use `submit_idea` and are not customer orders.

Customer data uses `profiles`, `orders`, `order_status_history`, `order_attachments`, `order_messages`, `notifications`, `support_tickets`, and `support_messages`.

Existing RPCs include:

- `submit_idea`
- `list_founder_ideas`
- `mark_idea_reviewed`
- `founder_customer_directory`
- `search_my_orders`
- `search_founder_orders`
- `respond_to_quote`
- `create_support_ticket`

RLS protects customer rows. Founder operations require `sixora_private.is_founder()` and active `founder_members` membership.

Private buckets:

- `profile-avatars`: images, 5 MB
- `project-attachments`: images, documents and allowed videos, 25 MB

# Founder onboarding

Founder access requires an existing verified Supabase Auth user and an active `public.founder_members` row.

An authorized database administrator can provision a confirmed UUID:

```sql
SELECT id, email
FROM auth.users
WHERE lower(email) = lower('<verified-founder-email>');

INSERT INTO public.founder_members (user_id, display_name, active)
VALUES ('<confirmed-auth-user-uuid>', '<display-name>', true);
```

No customer can create a founder row through the browser. Public and anonymous execution of founder idea RPCs is revoked. The SQL function bodies retain the `sixora_private.is_founder()` check.

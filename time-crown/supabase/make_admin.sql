-- =====================================================================
--  TIME CROWN — grant administrator access
--
--  1. Create the account first: Supabase Dashboard → Authentication →
--     Users → "Add user" (tick "Auto Confirm User"), or sign up on the site.
--  2. Replace the email below and run this in the SQL Editor.
--
--  The SQL Editor runs as the database owner, which is the only way to
--  create the FIRST admin. After that, admins are managed from SQL only —
--  there is deliberately no UI that can grant admin rights.
-- =====================================================================

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where lower(email) = lower('owner@your-domain.com')   -- ← change this
on conflict (user_id, role) do nothing;

-- Verify:
select u.email, r.role, r.created_at
from public.user_roles r
join auth.users u on u.id = r.user_id
where r.role = 'admin';

-- To REVOKE admin access later:
-- delete from public.user_roles
-- where role = 'admin'
--   and user_id = (select id from auth.users where lower(email) = lower('someone@example.com'));
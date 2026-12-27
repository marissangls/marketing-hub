-- 1. In Supabase open Authentication > Users > Add user > Create new user.
--    Use your email and a strong password, and tick "Auto Confirm User".
-- 2. Replace the email and name below, then run this file.
insert into public.members (id, email, name, fn, pos, must_change)
select id, email, 'Marissa Angelina', 'Marketing', 'admin', false from auth.users where email = 'YOUR-EMAIL@example.com';

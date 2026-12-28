-- Make an existing account an administrator (SPEC §2: admins are never created by public sign-up).
-- Run in Supabase → SQL Editor (or the Management API) after the person has registered normally.
-- Replace the email, run, and check that exactly one row was updated.
update public.profiles
set role = 'admin'
where id = (select id from auth.users where lower(email) = lower('person@example.com'));

-- To remove admin rights again:
-- update public.profiles set role = 'user' where id = (select id from auth.users where lower(email) = lower('person@example.com'));

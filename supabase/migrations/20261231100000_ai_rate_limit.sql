-- Rate limit for AI recommendations (SPEC §8: bound request frequency to control cost).
-- The Edge Function calls claim_ai_request() with the caller's own token before it calls Gemini.
-- Limits: one request every 20 seconds and 10 per hour, per user.

create table public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ai_requests_user_time_idx on public.ai_requests (user_id, created_at desc);

-- Nobody reads or writes this table directly; only the function below does.
alter table public.ai_requests enable row level security;
revoke all on public.ai_requests from anon, authenticated;

create function public.claim_ai_request()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_last timestamptz;
  v_hour int;
begin
  if v_uid is null then
    raise exception 'Sign in to get recommendations.' using errcode = '28000';
  end if;
  -- One claim at a time per user, so two quick requests can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended('ai_requests:' || v_uid::text, 0));

  delete from public.ai_requests where user_id = v_uid and created_at < now() - interval '1 day';
  select max(created_at), count(*) into v_last, v_hour
    from public.ai_requests
    where user_id = v_uid and created_at > now() - interval '1 hour';

  if v_last > now() - interval '20 seconds' then
    raise exception 'Please wait a few seconds before asking again.' using errcode = 'P0001', hint = 'rate_limit';
  end if;
  if v_hour >= 10 then
    raise exception 'You''ve asked for 10 recommendations in the last hour. Try again later.' using errcode = 'P0001', hint = 'rate_limit';
  end if;

  insert into public.ai_requests (user_id) values (v_uid);
end;
$$;

revoke execute on function public.claim_ai_request() from public, anon;
grant execute on function public.claim_ai_request() to authenticated;

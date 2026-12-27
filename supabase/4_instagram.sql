-- Already applied. Kept for reference or for moving to another project (replace the address below).
create table public.connections (id text primary key, token text not null, info jsonb not null default '{}', saved_at timestamptz not null default now(), expires_at timestamptz);
alter table public.connections enable row level security;
revoke all on public.connections from anon, authenticated;
grant all on public.connections to service_role;
insert into public.connections (id, token) values ('cron', encode(extensions.gen_random_bytes(32), 'hex'));
create extension if not exists pg_cron; create extension if not exists pg_net;
select cron.schedule('instagram-daily', '17 23 * * *', $job$ select net.http_post(url := 'https://ylieuwccpiazyhwcckby.supabase.co/functions/v1/instagram', headers := jsonb_build_object('Content-Type','application/json','x-hub-cron',(select token from public.connections where id='cron')), body := '{"action":"sync"}'::jsonb, timeout_milliseconds := 140000) $job$);

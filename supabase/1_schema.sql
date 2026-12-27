-- Marketing hub: tables and access rules. Run once in the Supabase SQL editor.
create table public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null, name text not null,
  fn text not null default 'Marketing' check (fn in ('Marketing','OGX','EWA')),
  pos text not null default 'staff' check (pos in ('staff','mb','vp','admin')),
  active boolean not null default true,
  must_change boolean not null default true,   -- temporary password not replaced yet
  created_at timestamptz not null default now());
do $$ declare t text; begin
  foreach t in array array['leads','products','templates','targets','content','activities','config'] loop
    execute format('create table public.%I (id text primary key check (id ~ ''^[A-Za-z0-9_.-]{1,80}$''), data jsonb not null check (jsonb_typeof(data) = ''object''), updated_at timestamptz not null default now(), updated_by uuid default auth.uid())', t);
  end loop; end $$;

-- 0 none, 1 staff, 2 MB, 3 VP, 4 superadmin. Archived people and temporary passwords count as 0.
create function public.my_level() returns int language sql stable security definer set search_path = '' as
$$ select coalesce((select case pos when 'admin' then 4 when 'vp' then 3 when 'mb' then 2 else 1 end from public.members where id = auth.uid() and active and not must_change), 0) $$;
-- OGX manages exchange products, EWA the others, Marketing and superadmin all
create function public.manages(kind text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where id = auth.uid() and active and not must_change and (pos = 'admin' or fn = 'Marketing' or fn = case when kind = 'exchange' then 'OGX' else 'EWA' end)) $$;
create function public.kind_of(p text) returns text language sql stable security definer set search_path = '' as
$$ select data->>'kind' from public.products where id = p $$;
create function public.touch() returns trigger language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['leads','products','templates','targets','content','activities','config'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create trigger touch before insert or update on public.%I for each row execute function public.touch()', t);
    execute format('create policy read on public.%I for select to authenticated using ((select public.my_level()) >= 1)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['leads','content','activities'] loop
    execute format('create policy ins on public.%I for insert to authenticated with check ((select public.my_level()) >= 1)', t);
    execute format('create policy upd on public.%I for update to authenticated using ((select public.my_level()) >= 1) with check ((select public.my_level()) >= 1)', t);
    execute format('create policy del on public.%I for delete to authenticated using ((select public.my_level()) >= 2)', t);
  end loop;
  foreach t in array array['templates','config'] loop
    execute format('create policy wr on public.%I for all to authenticated using ((select public.my_level()) >= 2) with check ((select public.my_level()) >= 2)', t);
  end loop; end $$;
create policy wr on public.targets for all to authenticated using ((select public.my_level()) >= 2 and public.manages(public.kind_of(data->>'p'))) with check ((select public.my_level()) >= 2 and public.manages(public.kind_of(data->>'p')));
create policy wr on public.products for all to authenticated using ((select public.my_level()) >= 3 and public.manages(data->>'kind')) with check ((select public.my_level()) >= 3 and public.manages(data->>'kind'));

-- People: everyone active can read the list, each person can always read their own row.
-- Nobody writes here from the browser. The "accounts" function does it after checking the caller.
alter table public.members enable row level security;
create policy read on public.members for select to authenticated using (id = auth.uid() or (select public.my_level()) >= 1);
revoke all on public.members from anon, authenticated; grant select on public.members to authenticated; grant all on public.members to service_role;
revoke execute on function public.my_level(), public.manages(text), public.kind_of(text) from public, anon;
grant execute on function public.my_level(), public.manages(text), public.kind_of(text) to authenticated, service_role;
alter publication supabase_realtime add table public.leads, public.products, public.templates, public.targets, public.content, public.activities, public.config, public.members;

-- teams inside a function. lead = team leader (same access as a functional)
alter table public.members add column team text not null default '' check (length(team) <= 40), add column lead boolean not null default false;

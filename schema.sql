-- 567 SLOTS 2: virtual coins only. Run once in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'Player' check (char_length(username) between 1 and 24),
  coins bigint not null default 1000 check (coins >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.game_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  game_name text not null check (game_name in ('slots','wheel','rocket','fishing','poker')),
  reward integer not null default 0 check (reward >= 0),
  created_at timestamptz not null default now()
);
create table if not exists public.daily_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  claim_date date not null default (timezone('utc',now())::date),
  created_at timestamptz not null default now(),
  primary key(user_id,claim_date)
);
alter table public.profiles enable row level security;
alter table public.game_history enable row level security;
alter table public.daily_claims enable row level security;
drop policy if exists "profile read authenticated" on public.profiles;
create policy "profile read authenticated" on public.profiles for select to authenticated using (true);
drop policy if exists "history read own" on public.game_history;
create policy "history read own" on public.game_history for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "claims read own" on public.daily_claims;
create policy "claims read own" on public.daily_claims for select to authenticated using ((select auth.uid())=user_id);
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
revoke all on public.game_history from anon, authenticated;
grant select on public.game_history to authenticated;
revoke all on public.daily_claims from anon, authenticated;
grant select on public.daily_claims to authenticated;
-- Public leaderboard exposes display name and coin total only.
create or replace view public.leaderboard_public with (security_invoker=true) as
 select username,coins from public.profiles;
grant select on public.leaderboard_public to authenticated;
-- Private helper schema: not exposed through the Data API.
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;
create or replace function app_private.ensure_profile(p_uid uuid,p_username text)
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,username,coins)
 values(p_uid,coalesce(nullif(left(trim(p_username),24),''),'Player'),1000)
 on conflict(id) do nothing;
end; $$;
revoke all on function app_private.ensure_profile(uuid,text) from public,anon,authenticated;
create or replace function public.ensure_my_profile(p_username text default 'Player')
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 perform app_private.ensure_profile(auth.uid(),p_username);
end; $$;
revoke all on function public.ensure_my_profile(text) from public,anon;
grant execute on function public.ensure_my_profile(text) to authenticated;
create or replace function public.claim_daily_virtual_coins()
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); today date:=timezone('utc',now())::date; new_balance bigint;
begin
 if uid is null then raise exception 'Sign in required'; end if;
 perform app_private.ensure_profile(uid,'Player');
 insert into public.daily_claims(user_id,claim_date) values(uid,today);
 update public.profiles set coins=coins+100 where id=uid returning coins into new_balance;
 return jsonb_build_object('coins_added',100,'balance',new_balance);
exception when unique_violation then raise exception 'Daily bonus already claimed';
end; $$;
revoke all on function public.claim_daily_virtual_coins() from public,anon;
grant execute on function public.claim_daily_virtual_coins() to authenticated;
create or replace function public.play_virtual_game(p_game text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); prize integer:=0; txt text; new_balance bigint;
begin
 if uid is null then raise exception 'Sign in required'; end if;
 if p_game not in ('slots','wheel','rocket','fishing','poker') then raise exception 'Unknown game'; end if;
 perform app_private.ensure_profile(uid,'Player');
 update public.profiles set coins=coins-10 where id=uid and coins>=10 returning coins into new_balance;
 if not found then raise exception 'Not enough virtual coins'; end if;
 -- Server-side demo outcomes. This is entertainment-only, not a cash game.
 if random()<0.25 then prize:=20; txt:='You found a virtual coin bonus!'; else txt:='Thanks for playing!'; end if;
 update public.profiles set coins=coins+prize where id=uid returning coins into new_balance;
 insert into public.game_history(user_id,game_name,reward) values(uid,p_game,prize);
 return jsonb_build_object('reward',prize,'balance',new_balance,'result_text',txt);
end; $$;
revoke all on function public.play_virtual_game(text) from public,anon;
grant execute on function public.play_virtual_game(text) to authenticated;

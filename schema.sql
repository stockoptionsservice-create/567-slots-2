
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  coins bigint not null default 1000 check (coins >= 0),
  role text not null default 'player'
    check (role in ('player', 'admin')),
  last_daily_bonus date,
  created_at timestamptz not null default now()
);

create table if not exists public.game_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  game text not null,
  bet integer not null,
  payout integer not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.game_history enable row level security;

drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile"
on public.profiles for select
to authenticated
using (id = auth.uid());

drop policy if exists "Read own game history" on public.game_history;
create policy "Read own game history"
on public.game_history for select
to authenticated
using (user_id = auth.uid());

create or replace function public.create_player_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, coins)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    1000
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.create_player_profile();

create or replace function public.play_game(
  p_user_id uuid,
  p_game text,
  p_bet integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coins bigint;
  v_payout integer := 0;
  v_net integer;
  v_roll integer;
  v_message text;
begin
  if p_game not in ('slots', 'wheel', 'fishing', 'rocket') then
    raise exception 'Invalid game';
  end if;

  if p_bet <> 10 then
    raise exception 'Invalid bet';
  end if;

  select coins into v_coins
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'Player profile not found';
  end if;

  if v_coins < p_bet then
    raise exception 'Not enough coins';
  end if;

  v_roll := floor(random() * 100)::integer;

  if p_game = 'slots' then
    if v_roll < 8 then v_payout := 50;
    elsif v_roll < 30 then v_payout := 15;
    else v_payout := 0;
    end if;
  elsif p_game = 'wheel' then
    if v_roll < 5 then v_payout := 100;
    elsif v_roll < 35 then v_payout := 20;
    else v_payout := 0;
    end if;
  elsif p_game = 'fishing' then
    if v_roll < 10 then v_payout := 40;
    elsif v_roll < 40 then v_payout := 15;
    else v_payout := 0;
    end if;
  elsif p_game = 'rocket' then
    if v_roll < 8 then v_payout := 60;
    elsif v_roll < 25 then v_payout := 20;
    else v_payout := 0;
    end if;
  end if;

  v_net := v_payout - p_bet;

  update public.profiles
  set coins = coins - p_bet + v_payout
  where id = p_user_id;

  insert into public.game_history(user_id, game, bet, payout)
  values (p_user_id, p_game, p_bet, v_payout);

  if v_payout > p_bet then
    v_message := 'Congratulations! You won.';
  elsif v_payout = p_bet then
    v_message := 'Your bet was returned.';
  else
    v_message := 'Better luck next time.';
  end if;

  return jsonb_build_object(
    'message', v_message,
    'payout', v_payout,
    'net_change', v_net
  );
end;
$$;

create or replace function public.claim_daily_bonus(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_last date;
begin
  select last_daily_bonus into v_last
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'Player profile not found';
  end if;

  if v_last = (now() at time zone 'utc')::date then
    raise exception 'Daily bonus already claimed';
  end if;

  update public.profiles
  set coins = coins + 100,
      last_daily_bonus = (now() at time zone 'utc')::date
  where id = p_user_id;

  return jsonb_build_object(
    'message', '100 virtual coins added to your account.'
  );
end;
$$;

revoke all on function public.play_game(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.claim_daily_bonus(uuid) from public, anon, authenticated;

grant execute on function public.play_game(uuid, text, integer) to service_role;
grant execute on function public.claim_daily_bonus(uuid) to service_role;

grant select on public.profiles to authenticated;
grant select on public.game_history to authenticated;

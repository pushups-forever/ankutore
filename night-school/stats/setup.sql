-- 夜の学校の人数カウンター。Supabase の agoude-push に適用ずみ（yoru_count）。
-- 表は外から見えない場所に置き、外からは下の3つの関数だけを呼べる。
create schema yoru;
create table yoru.live (sid uuid primary key, seen timestamptz not null default now());
create index live_seen on yoru.live (seen);
create table yoru.daily (
  day date primary key,
  players int not null default 0, -- その日に遊んだ人（端末）
  newcomers int not null default 0, -- そのうち、はじめての人
  plays int not null default 0 -- 始めた回数
);
alter table yoru.live enable row level security;
alter table yoru.daily enable row level security;
revoke all on schema yoru from public;

create function public.yoru_start(sid uuid, first_today boolean, first_ever boolean) returns void
language sql security definer set search_path = '' as $$
  delete from yoru.live where seen < now() - interval '10 minutes';
  insert into yoru.live (sid) values (yoru_start.sid) on conflict (sid) do update set seen = now();
  insert into yoru.daily as d (day, players, newcomers, plays)
    values ((now() at time zone 'Asia/Tokyo')::date, coalesce(first_today, false)::int, coalesce(first_ever, false)::int, 1)
    on conflict (day) do update set players = d.players + excluded.players, newcomers = d.newcomers + excluded.newcomers, plays = d.plays + 1;
$$;

create function public.yoru_beat(sid uuid) returns void
language sql security definer set search_path = '' as $$
  insert into yoru.live (sid) values (yoru_beat.sid) on conflict (sid) do update set seen = now();
$$;

create function public.yoru_stats() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'now', (select count(*) from yoru.live where seen > now() - interval '150 seconds'),
    'today', (now() at time zone 'Asia/Tokyo')::date,
    'people', (select coalesce(sum(newcomers), 0) from yoru.daily),
    'plays', (select coalesce(sum(plays), 0) from yoru.daily),
    'days', (select coalesce(json_agg(t), '[]') from (select day, players, newcomers, plays from yoru.daily order by day desc limit 30) t)
  );
$$;

revoke execute on function public.yoru_start(uuid, boolean, boolean), public.yoru_beat(uuid), public.yoru_stats() from public;
grant execute on function public.yoru_start(uuid, boolean, boolean), public.yoru_beat(uuid), public.yoru_stats() to anon;

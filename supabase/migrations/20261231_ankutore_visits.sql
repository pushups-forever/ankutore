create schema ankutore;
revoke all on schema ankutore from public;
create table ankutore.visits (
  day date not null,
  who text not null check (who ~ '^[0-9a-f]{32}$'),
  primary key (who, day)
);
alter table ankutore.visits enable row level security;
create index visits_day on ankutore.visits (day);

create function public.ankutore_visit(p_who text) returns void
language sql security definer set search_path = '' as $$
  insert into ankutore.visits (day, who) values ((now() at time zone 'Asia/Tokyo')::date, p_who) on conflict do nothing;
$$;

create function public.ankutore_stats() returns json
language sql stable security definer set search_path = '' as $$
  with t as (select (now() at time zone 'Asia/Tokyo')::date as d)
  select json_build_object(
    'total', (select count(distinct who) from ankutore.visits),
    'today', (select count(*) from ankutore.visits, t where day = t.d),
    'week', (select count(distinct who) from ankutore.visits, t where day > t.d - 7),
    'month', (select count(distinct who) from ankutore.visits, t where day > t.d - 30),
    'days', (select json_agg(json_build_object('d', x.day, 'n', x.n) order by x.day) from (
      select t.d - i as day, (select count(*) from ankutore.visits v where v.day = t.d - i) as n from t, generate_series(0, 29) i) x)
  );
$$;

revoke all on function public.ankutore_visit(text), public.ankutore_stats() from public, anon, authenticated;
grant execute on function public.ankutore_visit(text), public.ankutore_stats() to service_role;

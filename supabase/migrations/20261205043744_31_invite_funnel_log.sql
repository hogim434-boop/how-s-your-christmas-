-- =============================================================================
-- 31. 초대 흐름의 단계별 기록 (12.5)
-- =============================================================================
-- 지금까지는 "초대 버튼을 눌렀다(마이그레이션 30)"와 "가입했다"만 알 수 있었습니다.
-- 그 사이 어디서 사람이 빠지는지 보려고 단계마다 1줄씩 남깁니다.
--
--   [마을을 만든 사람 쪽]
--     capacity_open  = 처음 「초대」를 눌러 정원 창이 열림 (친구 마을을 만든 사람만 거치는 단계)
--     capacity_next  = 정원 창에서 「다음: 친구 초대하기」를 누름
--     capacity_save  = 정원 창에서 저장을 누름 (저장하면 창이 닫혀 초대 창으로는 안 감)
--     capacity_close = 정원 창을 그냥 닫음 (초대 창까지 가지 않음)
--     invite_open    = 초대 창이 열림 (주민 누구나)
--     → 그 다음 단계(버튼을 누름)는 public.invite_share_events 에 있습니다
--
--   [초대받은 사람 쪽]
--     landing_view   = 초대 링크를 열어 마을 이름 화면을 봄 (로그인 전이든 후든)
--                      💡 화면이 브라우저에서 그려질 때 남기므로, LINE·카톡이 링크 미리보기를 만들려고
--                         주소를 읽어 가는 것은 세지 않습니다 (미리보기 로봇은 화면 코드를 실행하지 않음)
--                      💡 같은 사람이 로그인하러 갔다가 돌아오면 2번 남습니다.
--                         그래서 브라우저마다 정한 무작위 표(visitor_key)와 로그인 여부를 함께 남겨 구분합니다.

-- 1. 기록 표
create table public.invite_funnel_events (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages (id) on delete cascade,
  -- 로그인 안 한 사람(초대받아 처음 온 사람)은 비어 있음
  user_id uuid references public.users (id) on delete set null,
  step text not null check (step in (
    'capacity_open', 'capacity_next', 'capacity_save', 'capacity_close', 'invite_open', 'landing_view'
  )),
  -- 초대 입구 화면에서만: 브라우저마다 정한 무작위 글자 (같은 사람이 여러 번 열었는지 구분용)
  visitor_key text check (char_length(visitor_key) <= 64),
  created_at timestamptz not null default now()
);
create index invite_funnel_events_village_idx on public.invite_funnel_events (village_id);
create index invite_funnel_events_step_time_idx on public.invite_funnel_events (step, created_at);

-- 보안 규칙을 켜고 브라우저 쪽 역할에는 권한을 주지 않습니다 (쓰기는 아래 함수로만)
alter table public.invite_funnel_events enable row level security;
revoke all on public.invite_funnel_events from public, anon, authenticated;

-- 2-1. 마을 안 단계 기록 함수 (그 마을 주민만)
create function public.record_invite_step(p_village uuid, p_step text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  if p_step not in ('capacity_open', 'capacity_next', 'capacity_save', 'capacity_close', 'invite_open') then
    raise exception 'bad_step';
  end if;
  insert into public.invite_funnel_events (village_id, user_id, step) values (p_village, v_uid, p_step);
end;
$$;

revoke execute on function public.record_invite_step(uuid, text) from public, anon, authenticated;
grant execute on function public.record_invite_step(uuid, text) to authenticated;

-- 2-2. 초대 입구 화면 기록 함수 (로그인 전에도 부를 수 있음 → anon에게도 허락)
--      초대 코드로 마을을 찾고, 없는 코드면 아무것도 남기지 않습니다
create function public.record_invite_landing(p_code text, p_visitor text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_village uuid;
begin
  select v.id into v_village from public.villages v where v.invite_code = p_code;
  if v_village is null then
    return;
  end if;
  insert into public.invite_funnel_events (village_id, user_id, step, visitor_key)
  values (v_village, (select auth.uid()), 'landing_view', left(p_visitor, 64));
end;
$$;

revoke execute on function public.record_invite_landing(text, text) from public, anon, authenticated;
grant execute on function public.record_invite_landing(text, text) to anon, authenticated;

-- 3. 보기 전용 표(뷰): 마을마다 한 줄, 초대 흐름의 단계별 숫자
--    대시보드 Table Editor에서 private 스키마 → invite_funnel 을 엽니다
create view private.invite_funnel as
select v.name as "마을",
  case v.kind when 'couple' then '커플' else '친구' end as "종류",
  cu.name as "만든사람",
  to_char(v.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "만든시각",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_open') as "정원창열림",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_next') as "정원창다음",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_save') as "정원창저장",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_close') as "정원창닫음",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'invite_open') as "초대창열림",
  (select count(*) from public.invite_share_events e where e.village_id = v.id) as "초대버튼누름",
  -- 초대받은 사람: 서로 다른 브라우저 수 (로그인 전에 본 사람 / 로그인한 뒤 본 사람)
  (select count(distinct f.visitor_key) from public.invite_funnel_events f
    where f.village_id = v.id and f.step = 'landing_view' and f.user_id is null) as "입구방문(로그인전)",
  (select count(distinct coalesce(f.user_id::text, f.visitor_key)) from public.invite_funnel_events f
    where f.village_id = v.id and f.step = 'landing_view' and f.user_id is not null) as "입구방문(로그인후)",
  (select count(*) from public.users u where u.signup_invite_code = v.invite_code) as "초대로가입",
  (select count(*) from public.residents r where r.village_id = v.id) - 1 as "들어온친구"
from public.villages v
left join public.users cu on cu.id = v.created_by
order by v.created_at desc;

comment on view private.invite_funnel is '마을별 초대 흐름 단계 숫자 (일본 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.invite_funnel from public, anon, authenticated;

-- 4. 보기 전용 표(뷰): 날짜별 합계 (기록이 쌓인 날부터 의미가 있습니다)
--    "마을" 칸은 그날 만든 마을 수, 나머지는 그날 일어난 일의 수(어느 날 만든 마을이든)
create view private.invite_funnel_daily as
with days as (
  select (created_at at time zone 'Asia/Tokyo')::date as d from public.invite_funnel_events
  union
  select (created_at at time zone 'Asia/Tokyo')::date from public.invite_share_events
)
select to_char(days.d, 'YYYY-MM-DD') as "날짜",
  (select count(*) from public.villages v where (v.created_at at time zone 'Asia/Tokyo')::date = days.d) as "만든마을",
  (select count(distinct f.village_id) from public.invite_funnel_events f
    where f.step = 'capacity_open' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "정원창연마을",
  (select count(distinct f.village_id) from public.invite_funnel_events f
    where f.step = 'capacity_next' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "정원창다음마을",
  (select count(distinct f.village_id) from public.invite_funnel_events f
    where f.step = 'invite_open' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "초대창연마을",
  (select count(distinct e.village_id) from public.invite_share_events e
    where (e.created_at at time zone 'Asia/Tokyo')::date = days.d) as "버튼누른마을",
  (select count(distinct f.visitor_key) from public.invite_funnel_events f
    where f.step = 'landing_view' and f.user_id is null and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "입구방문(로그인전)",
  (select count(*) from public.users u
    where u.signup_via = 'invite' and (u.created_at at time zone 'Asia/Tokyo')::date = days.d) as "초대로가입"
from days
order by days.d desc;

comment on view private.invite_funnel_daily is '날짜별 초대 흐름 합계 (일본 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.invite_funnel_daily from public, anon, authenticated;

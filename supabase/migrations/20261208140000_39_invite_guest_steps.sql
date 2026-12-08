-- =============================================================================
-- 39. 초대받은 사람의 "로그인 전 옷 입히기" 단계 기록 (12.8)
-- =============================================================================
-- 12.8 사용자 결정: 로그인하지 않은 사람이 초대 링크를 열면, 처음 온 사람(/start)처럼
--   옷 입히기 → 로그인 → 자동 입주 순서로 바꿨습니다 (흰 초대 카드·닉네임 입력 단계 없음).
-- 어디서 빠지는지 보려고, 로그인 전 단계 두 가지를 초대 흐름 기록(마이그레이션 31)에 더합니다.
--     guest_dress_done = 옷 입히기에서 확인을 누름
--     guest_login_tap  = 로그인 버튼(LINE·카카오·Google)을 누름
-- 💡 로그인 전이라 user_id는 비고, 브라우저마다 정한 무작위 표(visitor_key)로 셉니다.

-- 1. 기록 표가 받는 단계에 두 가지를 더합니다
alter table public.invite_funnel_events drop constraint invite_funnel_events_step_check;
alter table public.invite_funnel_events add constraint invite_funnel_events_step_check check (step in (
  'capacity_open', 'capacity_next', 'capacity_save', 'capacity_close', 'invite_open', 'landing_view',
  'howto_invite', 'howto_later',
  'newvillage_shown', 'newvillage_click', 'newvillage_later',
  'guest_dress_done', 'guest_login_tap'
));

-- 2. 로그인 전에도 부를 수 있는 기록 함수 (초대 입구 기록 record_invite_landing 과 같은 방식)
--    초대 코드로 마을을 찾고, 없는 코드면 아무것도 남기지 않습니다
create function public.record_invite_guest_step(p_code text, p_step text, p_visitor text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_village uuid;
begin
  if p_step not in ('guest_dress_done', 'guest_login_tap') then
    raise exception 'bad_step';
  end if;
  select v.id into v_village from public.villages v where v.invite_code = p_code;
  if v_village is null then
    return;
  end if;
  insert into public.invite_funnel_events (village_id, user_id, step, visitor_key)
  values (v_village, (select auth.uid()), p_step, left(p_visitor, 64));
end;
$$;

revoke execute on function public.record_invite_guest_step(text, text, text) from public, anon, authenticated;
grant execute on function public.record_invite_guest_step(text, text, text) to anon, authenticated;

-- 3. 날짜별 표에 두 칸을 더합니다 (입구방문 → 옷완료 → 로그인누름 → 초대로가입)
--    칸 순서를 바꾸려면 지우고 다시 만들어야 합니다 (나머지는 32와 같음)
drop view private.invite_funnel_daily;
create view private.invite_funnel_daily as
with days as (
  select (created_at at time zone 'Asia/Tokyo')::date as d from public.invite_funnel_events
  union
  select (created_at at time zone 'Asia/Tokyo')::date from public.invite_share_events
)
select to_char(days.d, 'YYYY-MM-DD') as "날짜",
  (select count(*) from public.villages v where (v.created_at at time zone 'Asia/Tokyo')::date = days.d) as "만든마을",
  (select count(distinct f.village_id) from public.invite_funnel_events f
    where f.step = 'howto_invite' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "이용방법초대마을",
  (select count(distinct f.village_id) from public.invite_funnel_events f
    where f.step = 'howto_later' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "이용방법나중에마을",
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
  (select count(distinct f.visitor_key) from public.invite_funnel_events f
    where f.step = 'guest_dress_done' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "옷완료(로그인전)",
  (select count(distinct f.visitor_key) from public.invite_funnel_events f
    where f.step = 'guest_login_tap' and (f.created_at at time zone 'Asia/Tokyo')::date = days.d) as "로그인누름(로그인전)",
  (select count(*) from public.users u
    where u.signup_via = 'invite' and (u.created_at at time zone 'Asia/Tokyo')::date = days.d) as "초대로가입"
from days
order by days.d desc;

comment on view private.invite_funnel_daily is '날짜별 초대 흐름 합계 (일본 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.invite_funnel_daily from public, anon, authenticated;

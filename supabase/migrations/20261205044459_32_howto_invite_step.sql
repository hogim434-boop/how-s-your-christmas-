-- =============================================================================
-- 32. 이용 방법 창의 「친구 초대하기」·「나중에」 기록 (12.5)
-- =============================================================================
-- 마을을 만든 사람이 아직 혼자일 때, 이용 방법 마지막 단계의 버튼이 「친구 초대하기」로 바뀝니다.
-- 이 버튼을 눌렀는지 / 「나중에」를 눌렀는지를 초대 흐름 기록(마이그레이션 31)에 더합니다.
--     howto_invite = 「친구 초대하기」를 누름 (그 뒤 친구 마을은 정원 창 → 초대 창, 커플 마을은 바로 초대 창)
--     howto_later  = 「나중에」를 누름 (창 바깥이나 X로 닫은 것은 세지 않습니다)
--
-- 💡 판단할 때: 「이용방법초대」를 누른 마을 중 「초대버튼누름」까지 간 비율이 낮으면,
--    내용을 안 읽고 큰 버튼을 습관처럼 누른 것일 수 있습니다

-- 1. 기록 표가 받는 단계에 두 가지를 더합니다
alter table public.invite_funnel_events drop constraint invite_funnel_events_step_check;
alter table public.invite_funnel_events add constraint invite_funnel_events_step_check check (step in (
  'capacity_open', 'capacity_next', 'capacity_save', 'capacity_close', 'invite_open', 'landing_view',
  'howto_invite', 'howto_later'
));

-- 2. 기록 함수가 받는 단계에도 두 가지를 더합니다 (나머지는 31과 같음)
create or replace function public.record_invite_step(p_village uuid, p_step text)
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
  if p_step not in ('capacity_open', 'capacity_next', 'capacity_save', 'capacity_close', 'invite_open',
                    'howto_invite', 'howto_later') then
    raise exception 'bad_step';
  end if;
  insert into public.invite_funnel_events (village_id, user_id, step) values (p_village, v_uid, p_step);
end;
$$;

-- 3. 마을별 보기에 두 칸을 더합니다 (칸 순서가 바뀌어서 지우고 다시 만듭니다)
drop view private.invite_funnel;
create view private.invite_funnel as
select v.name as "마을",
  case v.kind when 'couple' then '커플' else '친구' end as "종류",
  cu.name as "만든사람",
  to_char(v.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "만든시각",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'howto_invite') as "이용방법초대",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'howto_later') as "이용방법나중에",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_open') as "정원창열림",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_next') as "정원창다음",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_save') as "정원창저장",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'capacity_close') as "정원창닫음",
  (select count(*) from public.invite_funnel_events f where f.village_id = v.id and f.step = 'invite_open') as "초대창열림",
  (select count(*) from public.invite_share_events e where e.village_id = v.id) as "초대버튼누름",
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

-- 4. 날짜별 보기에도 두 칸을 더합니다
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
  (select count(*) from public.users u
    where u.signup_via = 'invite' and (u.created_at at time zone 'Asia/Tokyo')::date = days.d) as "초대로가입"
from days
order by days.d desc;

comment on view private.invite_funnel_daily is '날짜별 초대 흐름 합계 (일본 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.invite_funnel_daily from public, anon, authenticated;

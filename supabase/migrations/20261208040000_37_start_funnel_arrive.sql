-- 37. 첫 화면 "도착" 단계 추가 (12.8)
--
-- 첫 화면 기록(landing_view)은 화면 준비(React 연결)가 끝난 뒤에야 보내져서,
-- 느린 인터넷에서 버튼이 뜨기 전에 떠난 사람은 세어지지 않았습니다.
-- HTML이 도착하자마자 보내는 page_arrive를 더해, "도착 → 첫 화면 → 누름"을 나눠 봅니다.
-- (components/auth/ArrivalBeacon.tsx)

alter table public.start_funnel_events drop constraint start_funnel_events_step_check;
alter table public.start_funnel_events add constraint start_funnel_events_step_check check (step in (
  'page_arrive', 'landing_view', 'start_tap', 'login_open', 'kind_pick', 'dress_done', 'login_tap', 'village_made'
));

create or replace function public.record_start_step(p_step text, p_detail text, p_visitor text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_step not in ('page_arrive', 'landing_view', 'start_tap', 'login_open', 'kind_pick', 'dress_done', 'login_tap', 'village_made') then
    raise exception 'bad_step';
  end if;
  insert into public.start_funnel_events (step, detail, visitor_key, user_id)
  values (p_step, left(p_detail, 32), left(p_visitor, 64), (select auth.uid()));
end;
$$;

revoke execute on function public.record_start_step(text, text, text) from public, anon, authenticated;
grant execute on function public.record_start_step(text, text, text) to anon, authenticated;

-- 날짜별 표에 "도착" 칸을 맨 앞에 넣습니다 (칸 순서를 바꾸려면 지우고 다시 만들어야 합니다)
drop view private.start_funnel_daily;
create view private.start_funnel_daily as
select (e.created_at at time zone 'Asia/Tokyo')::date as "날짜",
  count(distinct e.visitor_key) filter (where e.step = 'page_arrive') as "도착",
  count(distinct e.visitor_key) filter (where e.step = 'landing_view') as "첫화면",
  count(distinct e.visitor_key) filter (where e.step = 'start_tap') as "村を作る",
  count(distinct e.visitor_key) filter (where e.step = 'login_open') as "ログイン(기존)",
  count(distinct e.visitor_key) filter (where e.step = 'kind_pick') as "종류고름",
  count(distinct e.visitor_key) filter (where e.step = 'kind_pick' and e.detail = 'couple') as "종류_커플",
  count(distinct e.visitor_key) filter (where e.step = 'dress_done') as "옷완료",
  count(distinct e.visitor_key) filter (where e.step = 'login_tap') as "로그인누름",
  count(distinct e.visitor_key) filter (where e.step = 'login_tap' and e.detail = 'line') as "로그인_LINE",
  count(distinct e.visitor_key) filter (where e.step = 'login_tap' and e.detail = 'google') as "로그인_Google",
  count(distinct e.visitor_key) filter (where e.step = 'login_tap' and e.detail = 'kakao') as "로그인_카카오",
  count(distinct e.visitor_key) filter (where e.step = 'village_made') as "마을생김"
from public.start_funnel_events e
group by 1
order by 1 desc;

comment on view private.start_funnel_daily is '로그인 전 마을 만들기 흐름의 날짜별 단계 숫자 (일본 시간, 브라우저 수)';
revoke all on private.start_funnel_daily from public, anon, authenticated;

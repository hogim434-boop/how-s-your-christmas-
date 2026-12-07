-- 36. 로그인 전 "마을 만들기" 흐름의 단계 기록 (12.7)
--
-- 12.7 사용자 결정: 첫 화면을 「村を作る」 → 누구와 → 옷 입히기 → 로그인 순서로 바꿨습니다.
-- 단계마다 몇 명이 남는지 보려고, 로그인 전에도 남길 수 있는 기록 표를 만듭니다.
--
-- 단계
--  - landing_view : 첫 화면(초대 링크가 아닌 /)을 봄
--  - start_tap    : 「村を作る」를 누름
--  - login_open   : 첫 화면의 작은 「ログイン」을 누름 (이미 가입한 사람용 길)
--  - kind_pick    : 友達と / 恋人と 를 고름 (detail: friends | couple)
--  - dress_done   : 옷 입히기에서 확인을 누름
--  - login_tap    : 로그인 버튼을 누름 (detail: line | kakao | google)
--  - village_made : 로그인 뒤 마을이 자동으로 만들어짐 (detail: friends | couple)
--
-- visitor_key: 브라우저마다 만든 무작위 글자(사람 정보 아님). 로그인 도중 브라우저가 바뀌어도
--              같은 사람으로 셀 수 있게, 화면이 로그인 주소에 실어 보낸 값을 village_made 에도 씁니다.
-- 브라우저는 /api/start-log 를 거쳐 기록합니다(페이지를 떠나는 순간에도 전송되도록 sendBeacon 사용).

create table public.start_funnel_events (
  id uuid primary key default gen_random_uuid(),
  step text not null check (step in (
    'landing_view', 'start_tap', 'login_open', 'kind_pick', 'dress_done', 'login_tap', 'village_made'
  )),
  detail text check (char_length(detail) <= 32),
  visitor_key text check (char_length(visitor_key) <= 64),
  user_id uuid references public.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index start_funnel_events_step_time_idx on public.start_funnel_events (step, created_at);

-- 표는 아무도 직접 읽고 쓰지 못하게 막고, 아래 함수로만 넣습니다
alter table public.start_funnel_events enable row level security;
revoke all on public.start_funnel_events from public, anon, authenticated;

create function public.record_start_step(p_step text, p_detail text, p_visitor text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_step not in ('landing_view', 'start_tap', 'login_open', 'kind_pick', 'dress_done', 'login_tap', 'village_made') then
    raise exception 'bad_step';
  end if;
  insert into public.start_funnel_events (step, detail, visitor_key, user_id)
  values (p_step, left(p_detail, 32), left(p_visitor, 64), (select auth.uid()));
end;
$$;

revoke execute on function public.record_start_step(text, text, text) from public, anon, authenticated;
grant execute on function public.record_start_step(text, text, text) to anon, authenticated;

-- 날짜별(일본 시간) 단계마다 "몇 명(브라우저)"이 지나갔는지. 대시보드 Table Editor에서 private 스키마를 골라 엽니다
create view private.start_funnel_daily as
select (e.created_at at time zone 'Asia/Tokyo')::date as "날짜",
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

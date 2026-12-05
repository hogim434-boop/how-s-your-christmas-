-- =============================================================================
-- 33. 스토리 편지 링크: LINE 공유 기록 + 편지 쓰기 페이지 열림 기록 (12.5)
-- =============================================================================
-- 12.5 점검: 스토리 공유를 15명이 눌렀는데 편지는 4통뿐이었고, 12.5 새벽 4시 이후 편지 쓰기 페이지가 한 번도 열리지 않았습니다.
--   원인: 인스타 스토리에는 그림만 올라가고, 링크 스티커는 사용자가 손으로 붙여야 해서 링크가 거의 전해지지 않음.
--   대책(A안): 일본어 화면에서 「LINEで送る」를 맨 위에 두어 링크를 LINE 대화방으로 바로 보내게 합니다.
--
-- 이 마이그레이션이 하는 일
--   1. 공유 기록(story_share_events)이 'line'(LINE으로 보내기 버튼)도 받도록
--   2. 편지 쓰기 페이지(/to/코드)가 열린 기록 표 story_view_events + 기록 함수 (로그인 없이 부름)
--   3. 관리용 보기 표 story_share_log 에 「LINE공유」「페이지열림」 칸 추가
--
-- 💡 지금까지 페이지 열림은 서버 기록(로그)으로만 짐작했는데, 한 번 열 때 두 번 세지고(제목 만들 때 + 화면 그릴 때)
--    LINE·인스타가 미리보기 카드를 만들려고 보내는 로봇도 섞였습니다. 그래서 브라우저에서 직접 한 번만 남깁니다.

-- 1. 공유 기록이 받는 버튼 종류에 'line'을 더합니다
alter table public.story_share_events drop constraint if exists story_share_events_kind_check;
alter table public.story_share_events add constraint story_share_events_kind_check
  check (kind in ('share', 'copy', 'line'));

create or replace function public.record_story_share(p_village uuid, p_kind text default null)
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
  insert into public.story_share_events (village_id, user_id, kind)
  values (p_village, v_uid, case when p_kind in ('share', 'copy', 'line') then p_kind end);
end;
$$;

-- 2. 편지 쓰기 페이지 열림 기록
--    visitor_key: 브라우저마다 정한 무작위 글자 (같은 사람이 여러 번 열어도 한 사람으로 셀 수 있게). 사람 정보는 담지 않습니다
create table public.story_view_events (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.story_links (code) on delete cascade,
  visitor_key text check (char_length(visitor_key) <= 64),
  created_at timestamptz not null default now()
);

comment on table public.story_view_events is '스토리 편지 링크(/to/코드) 페이지가 브라우저에서 열린 기록. 미리보기 로봇은 세지 않음';

create index story_view_events_code_idx on public.story_view_events (code, created_at);

alter table public.story_view_events enable row level security;
revoke all on public.story_view_events from public, anon, authenticated;

-- 로그인 전에도 부를 수 있음 → anon에게도 허락. 없는 코드면 아무것도 남기지 않습니다
create function public.record_story_view(p_code text, p_visitor text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.story_links s where s.code = p_code) then
    return;
  end if;
  insert into public.story_view_events (code, visitor_key) values (p_code, left(p_visitor, 64));
end;
$$;

revoke execute on function public.record_story_view(text, text) from public, anon, authenticated;
grant execute on function public.record_story_view(text, text) to anon, authenticated;

-- 3. 관리용 보기 표를 새 칸과 함께 다시 만듭니다 (칸 순서가 바뀌어 replace 대신 drop → create)
drop view if exists private.story_share_log;

create view private.story_share_log as
select u.name as "이름",
  v.name as "마을",
  to_char(l.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "링크받은시각",
  count(e.id) filter (where e.kind = 'line') as "LINE공유",
  count(e.id) filter (where e.kind = 'share') as "인스타공유",
  count(e.id) filter (where e.kind = 'copy') as "링크복사",
  count(e.id) filter (where e.kind is null) as "구분없음(이전기록)",
  count(e.id) as "누른횟수합계",
  to_char(max(e.created_at) at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "마지막공유",
  (select count(distinct sv.visitor_key) from public.story_view_events sv where sv.code = l.code) as "페이지연사람",
  (select count(*) from public.story_view_events sv where sv.code = l.code) as "페이지열림",
  (select count(*) from public.guest_letters g
    where g.village_id = l.village_id and g.recipient_id = l.user_id) as "받은스토리편지",
  l.code as "링크코드"
from public.story_links l
join public.users u on u.id = l.user_id
join public.villages v on v.id = l.village_id
left join public.story_share_events e on e.village_id = l.village_id and e.user_id = l.user_id
group by l.code, l.village_id, l.user_id, l.created_at, u.name, v.name
order by max(e.created_at) desc nulls last, l.created_at desc;

comment on view private.story_share_log is '스토리 링크를 받아 간 사람과 공유 횟수·페이지 열림 (일본 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.story_share_log from public, anon, authenticated;

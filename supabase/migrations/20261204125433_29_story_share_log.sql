-- =============================================================================
-- 29. 스토리 링크 공유 기록 보기 (12.4)
-- =============================================================================
-- 대시보드 Table Editor에서 private 스키마 → story_share_log 를 열면
-- "누가 스토리 링크를 받아 갔고, 인스타(공유 버튼)로 몇 번 올렸는지"를 한눈에 봅니다.
--
-- 💡 지금까지는 「공유」 버튼과 「링크 복사」 버튼을 눌러도 똑같이 1줄만 남아서 둘을 구분할 수 없었습니다.
--    그래서 기록에 kind(어느 버튼인지) 칸을 더합니다.
--      - share = 공유 버튼 (스토리 이미지를 인스타 등으로 보냄)
--      - copy  = 링크 복사 버튼
--      - 비어 있음(null) = 이 변경 전에 남은 기록 (어느 버튼인지 모름)

-- 1. 기록 표에 "어느 버튼" 칸 더하기 (예전 기록은 비워 둠)
alter table public.story_share_events
  add column kind text check (kind in ('share', 'copy'));

-- 2. 기록 함수: 버튼 종류를 받도록 바꿉니다
--    p_kind에 기본값(null)이 있어서, 아직 새로 고치지 않은 화면이 예전처럼 마을 id만 보내도 그대로 동작합니다
drop function if exists public.record_story_share(uuid);

create function public.record_story_share(p_village uuid, p_kind text default null)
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
  values (p_village, v_uid, case when p_kind in ('share', 'copy') then p_kind end);
end;
$$;

revoke execute on function public.record_story_share(uuid, text) from public, anon, authenticated;
grant execute on function public.record_story_share(uuid, text) to authenticated;

-- 3. 보기 전용 표(뷰): 스토리 링크를 받아 간 사람 한 줄씩 (같은 사람이라도 마을마다 따로)
--    "링크를 받아 갔다" = 스토리 공유 창을 열어 링크 코드가 만들어졌다는 뜻입니다 (my_story_code)
create view private.story_share_log as
select u.name as "이름",
  v.name as "마을",
  to_char(l.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "링크받은시각",
  count(e.id) filter (where e.kind = 'share') as "인스타공유",
  count(e.id) filter (where e.kind = 'copy') as "링크복사",
  count(e.id) filter (where e.kind is null) as "구분없음(이전기록)",
  count(e.id) as "누른횟수합계",
  to_char(max(e.created_at) at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "마지막공유",
  (select count(*) from public.guest_letters g
    where g.village_id = l.village_id and g.recipient_id = l.user_id) as "받은스토리편지",
  l.code as "링크코드"
from public.story_links l
join public.users u on u.id = l.user_id
join public.villages v on v.id = l.village_id
left join public.story_share_events e on e.village_id = l.village_id and e.user_id = l.user_id
group by l.code, l.village_id, l.user_id, l.created_at, u.name, v.name
order by max(e.created_at) desc nulls last, l.created_at desc;

comment on view private.story_share_log is '스토리 링크를 받아 간 사람과 공유 횟수 (일본·한국 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.story_share_log from public, anon, authenticated;

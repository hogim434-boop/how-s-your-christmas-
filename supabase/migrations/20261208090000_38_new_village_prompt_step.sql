-- =============================================================================
-- 38. 「다른 친구와도 마을 만들기」 안내 기록 (12.8)
-- =============================================================================
-- 초대받아 들어온 사람이 첫 편지를 보낸 뒤 화면 아래에 「다른 친구와도 마을 만들기」 카드가 한 번 뜹니다.
-- 그 카드가 보였는지 / 「村を作る」를 눌렀는지 / 「あとで」를 눌렀는지를 초대 흐름 기록(마이그레이션 31)에 더합니다.
--     newvillage_shown = 카드가 보임
--     newvillage_click = 「村を作る」를 누름 (→ /villages/new)
--     newvillage_later = 「あとで」를 누름
--
-- 💡 판단할 때: newvillage_click을 누른 사람 중 그 뒤에 실제로 마을을 만든 사람(villages.created_by)의 비율을 봅니다.
--    비교 기준(12.8): 초대받은 사람 294명 중 11명(3.7%)이 나중에 마을을 만들었습니다.

-- 1. 기록 표가 받는 단계에 세 가지를 더합니다
alter table public.invite_funnel_events drop constraint invite_funnel_events_step_check;
alter table public.invite_funnel_events add constraint invite_funnel_events_step_check check (step in (
  'capacity_open', 'capacity_next', 'capacity_save', 'capacity_close', 'invite_open', 'landing_view',
  'howto_invite', 'howto_later',
  'newvillage_shown', 'newvillage_click', 'newvillage_later'
));

-- 2. 기록 함수가 받는 단계에도 세 가지를 더합니다 (나머지는 32와 같음)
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
                    'howto_invite', 'howto_later',
                    'newvillage_shown', 'newvillage_click', 'newvillage_later') then
    raise exception 'bad_step';
  end if;
  insert into public.invite_funnel_events (village_id, user_id, step) values (p_village, v_uid, p_step);
end;
$$;

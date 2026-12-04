-- ============================================================================
-- 28. 정원 바꾸기 — 메뉴의 「마을 정원」에서 늘리기·줄이기 (12.4 사용자 결정)
-- ============================================================================
--
-- 27 파일과 무엇이 다른가요?
--   27 파일은 "지금 인원으로 줄이기" 버튼 하나(shrink_village_capacity)였습니다.
--   12.4에 화면을 "메뉴에서 숫자로 정원 조절하기"로 바꾸기로 해서, 늘리기·줄이기 둘 다 되는 함수로 바꿉니다.
--   27의 함수는 화면을 배포하기 전이라 아무도 쓰지 않았으므로 지웁니다.
--
-- 규칙
--   - 마을을 "만든 사람"만, 친구 마을만 (커플 마을은 언제나 2명)
--   - 고를 수 있는 범위: "지금 주민 수(최소 3)" ~ 30명
--     → 지금 있는 사람보다 적게는 못 내립니다. 3명 밑으로도 못 내립니다(2명이면 편지 한 통에 50%가 차 버려서)
--   - 사람이 정원보다 많이 들어오면 지금처럼 자동으로 늘어납니다(09 파일 residents_before_insert)
--   - 처음 「초대」를 누를 때 이 창을 한 번 거칩니다(화면 쪽, 기본값 3)
--
-- 💡 줄이기는 여전히 이 함수 안에서만 됩니다. 27 파일의 트리거(villages_before_update)가
--    "줄이기 허용" 표시(hyc.allow_capacity_shrink)를 보는 방식을 그대로 씁니다. 늘리기는 원래 막혀 있지 않습니다.
-- ⚠️ 화면 쪽 짝: lib/villages/rules.ts의 VILLAGE_CAPACITY_MIN(3)·MAX(30), lib/villages/capacity.ts의 capacityRange
--
-- 오류 코드: not_signed_in(로그인 안 함) / not_creator(만든 사람이 아님) / not_friends(커플 마을)
--            / invalid_capacity(범위 밖)

drop function if exists public.shrink_village_capacity(uuid);

create function public.set_village_capacity(p_village uuid, p_capacity int)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind text;
  v_created_by uuid;
  v_capacity int;
  v_residents int;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;

  -- for update: 바꾸는 동안 친구가 동시에 들어와도 한 명씩 차례로 처리되도록 마을 줄을 잠깐 잠급니다
  select v.kind, v.created_by, v.capacity into v_kind, v_created_by, v_capacity
    from public.villages v where v.id = p_village for update;

  -- 없는 마을이거나 내가 만든 마을이 아니면 똑같이 not_creator (다른 마을이 있는지 알려 주지 않으려고)
  if v_created_by is distinct from v_uid then
    raise exception 'not_creator';
  end if;
  if v_kind <> 'friends' then
    raise exception 'not_friends';
  end if;

  select count(*)::int into v_residents from public.residents r where r.village_id = p_village;
  -- 범위: 지금 주민 수(최소 3) ~ 30
  if p_capacity is null or p_capacity < greatest(3, v_residents) or p_capacity > 30 then
    raise exception 'invalid_capacity';
  end if;

  -- 같은 값이면 아무것도 하지 않습니다
  if p_capacity = v_capacity then
    return v_capacity;
  end if;

  -- 줄일 때만 필요하지만, 늘릴 때 켜도 해가 없어서 항상 켭니다 (이 요청 안에서만)
  perform set_config('hyc.allow_capacity_shrink', 'on', true);
  update public.villages v set capacity = p_capacity where v.id = p_village;
  perform set_config('hyc.allow_capacity_shrink', 'off', true);

  -- 기준 인원이 바뀌어 진행률이 달라졌으므로, 장식 최고 단계·대왕별 시각 기록을 다시 계산합니다
  perform private.refresh_village_peak(p_village);

  return p_capacity;
end;
$$;

comment on function public.set_village_capacity(uuid, int) is
  '마을을 만든 사람이 정원을 바꿉니다(지금 주민 수(최소 3) ~ 30). 친구 마을만. 저장된 정원을 돌려줍니다';

revoke execute on function public.set_village_capacity(uuid, int) from public, anon;
grant execute on function public.set_village_capacity(uuid, int) to authenticated;

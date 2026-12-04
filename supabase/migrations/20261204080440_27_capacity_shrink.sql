-- ============================================================================
-- 27. 정원 줄이기 — "지금 모인 인원으로 트리 완성하기" (12.4 사용자 결정)
-- ============================================================================
--
-- 왜 필요한가요?
--   편지는 "한 사람에게 한 통"만 쓸 수 있습니다(01 파일 letters_one_per_pair_idx).
--   그래서 주민이 정원보다 적으면, 모두가 서로에게 다 써도 트리가 끝까지 완성될 수 없습니다.
--   예) 정원 10명에 3명이 모인 마을: 써야 할 편지 10×9 = 90통, 셋이 쓸 수 있는 최대 3×2 = 6통 → 장식 0개
--   12.4 기준으로 이렇게 막힌 마을이 많고, 친구는 대부분 마을이 생긴 지 하루 안에 들어와서
--   그 뒤에 정원이 채워지는 일은 드뭅니다.
--
-- 새 규칙 (11.28 "정원은 줄일 수 없음"을 바꿈)
--   - 마을을 "만든 사람"만 줄일 수 있습니다
--   - 줄이는 값은 언제나 "지금 주민 수"입니다. 다만 가장 작은 정원 3명 아래로는 내려가지 않습니다
--     (2명이면 편지 한 통에 50%가 차 버리던 11.28의 문제가 다시 생기지 않게)
--   - 친구 마을만 (커플 마을은 언제나 2명)
--   - 직접 "늘리는" 기능은 두지 않습니다. 사람이 더 들어오면 지금처럼 자동으로 늘어납니다(09 파일 residents_before_insert)
--
-- 💡 표에 "고치기 권한"을 열지 않고 함수(shrink_village_capacity)로만 줄이게 합니다. (20 파일 rename_village와 같은 방식)
-- ⚠️ 화면 쪽 짝: lib/villages/rules.ts의 VILLAGE_CAPACITY_MIN(3). 바꿀 때 함께 고칩니다.
--
-- 오류 코드: not_signed_in(로그인 안 함) / not_creator(만든 사람이 아님) / not_friends(커플 마을)
--            / nothing_to_shrink(이미 지금 인원 이하라 줄일 것이 없음)

-- ---------------------------------------------------------------------------
-- 1. 마을 트리거: 정원 줄이기는 "줄이기 함수 안에서만" 허용
-- ---------------------------------------------------------------------------
-- 💡 줄이기 함수가 잠깐 켜 두는 표시(hyc.allow_capacity_shrink = 'on')가 있을 때만 줄일 수 있습니다.
--    set_config(..., true)로 켠 표시는 "그 요청(트랜잭션)이 끝나면" 저절로 꺼지므로, 다른 요청에는 영향이 없습니다.
--    그 밖의 길(다른 함수, 운영자의 일반 update)로는 여전히 줄일 수 없습니다.
create or replace function private.villages_before_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind is distinct from old.kind then
    raise exception 'kind_locked';
  end if;
  if new.invite_code is distinct from old.invite_code
     or new.created_by is distinct from old.created_by then
    raise exception 'locked_column';
  end if;
  -- current_setting(이름, true): 표시가 없으면 오류 대신 빈 값(null)을 돌려줍니다
  if new.capacity < old.capacity
     and current_setting('hyc.allow_capacity_shrink', true) is distinct from 'on' then
    raise exception 'capacity_cannot_shrink';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. 정원 줄이기 함수: 정원을 "지금 주민 수(최소 3)"로 맞추고 새 정원을 돌려줍니다
-- ---------------------------------------------------------------------------
create function public.shrink_village_capacity(p_village uuid)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_kind text;
  v_created_by uuid;
  v_capacity int;
  v_residents int;
  v_new int;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;

  -- for update: 줄이는 동안 친구가 동시에 들어와도 한 명씩 차례로 처리되도록 마을 줄을 잠깐 잠급니다
  --  (주민이 들어올 때의 트리거 residents_before_insert도 같은 줄을 잠그고 세기 때문에 순서가 엉키지 않습니다)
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
  -- 새 정원 = 지금 주민 수. 가장 작은 정원 3명 아래로는 내려가지 않습니다
  v_new := greatest(3, v_residents);

  if v_capacity is null or v_new >= v_capacity then
    raise exception 'nothing_to_shrink';
  end if;

  -- 이 요청 안에서만 "줄이기 허용" 표시를 켭니다 (트리거가 이 표시를 봅니다)
  perform set_config('hyc.allow_capacity_shrink', 'on', true);
  update public.villages v set capacity = v_new where v.id = p_village;
  perform set_config('hyc.allow_capacity_shrink', 'off', true);

  -- 기준 인원이 줄어 진행률이 올라갔으므로, 장식 최고 단계·대왕별 시각 기록을 다시 계산합니다
  perform private.refresh_village_peak(p_village);

  return v_new;
end;
$$;

comment on function public.shrink_village_capacity(uuid) is
  '마을을 만든 사람이 정원을 지금 주민 수(최소 3)로 줄입니다. 친구 마을만. 새 정원을 돌려줍니다';

revoke execute on function public.shrink_village_capacity(uuid) from public, anon;
grant execute on function public.shrink_village_capacity(uuid) to authenticated;

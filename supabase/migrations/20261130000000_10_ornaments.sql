-- 10. 손으로 다는 트리: 주민이 대왕 트리에 직접 다는 장식 (11.30 확정, Task 027-3)
--
-- 무엇을 만드나요?
--  1) ornaments 표: 주민이 단 장식 한 개가 한 줄입니다 (어느 자리에, 어떤 종류·색으로, 단계마다 어떤 무늬를 골랐는지)
--  2) private.ornament_stage: 내가 쓴 편지 수로 얻은 단계(0~4)를 계산
--  3) village_ornaments: 마을의 장식 목록 읽기. "누가 달았는지"는 내보내지 않고, 내 것인지(mine)만 알려 줍니다
--  4) hang_ornaments: 첫 편지를 쓴 주민이 자기 몫을 한 번에 답니다 (디자인 1~3개를 몫에 고르게 나눔)
--  5) pick_ornament_upgrade: 단계가 올랐을 때 무늬를 하나 고릅니다 (내 그 종류 장식 전부에 적용, 한 번 고르면 못 바꿈)
--
-- 규칙의 짝: lib/decor/ornaments.ts (화면 쪽 계산). 규칙을 바꿀 때 함께 고칩니다.
--  - 트리 장식은 40개. 한 사람 몫 = 40 ÷ 기준 인원(내림), 기준 인원 = greatest(정원, 주민 수), 커플 마을은 2명
--  - s단계는 내 편지가 1 + 반올림((s-1) × (M-1) ÷ 3)통째일 때. M = 내가 쓸 개수(친구 마을: 기준 인원 - 1, 커플 마을: 질문지 4 + 편지 1 = 5)
--  - 장식은 "언제나 지금 값"을 따릅니다. 편지를 지우면 단계가 내려가고, 한 통도 없으면 0단계(화면에 그리지 않음)가 됩니다.

-- ---------------------------------------------------------------------------
-- 1. 표
-- ---------------------------------------------------------------------------
create table public.ornaments (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  -- 트리의 자리 번호. ⚠️ 화면 쪽 값: lib/village/treeSlots.ts 의 TREE_SLOTS (40자리, 순서를 바꾸면 안 됩니다)
  slot smallint not null check (slot between 0 and 39),
  -- 장식 종류. ⚠️ 화면 쪽 값: components/village/upgradedOrnaments.ts 의 STAGED_KINDS
  kind text not null check (kind in ('bauble', 'yellow_bell', 'stocking', 'candy_cane', 'snowflake', 'cookie')),
  -- 색. ⚠️ 화면 쪽 값: lib/decor/ornamentColors.ts 의 ORNAMENT_COLORS (캐릭터 옷 색에서 크림색을 뺀 9가지)
  color text not null check (color in ('red', 'pink', 'yellow', 'green', 'sky', 'navy', 'purple', 'brown', 'black')),
  -- 2·3·4단계에서 고른 무늬 번호 (아직 안 골랐으면 비어 있음). 쿠키의 3단계만 0~2, 나머지는 0~1
  pick2 smallint check (pick2 between 0 and 1),
  pick3 smallint check (pick3 between 0 and 2),
  pick4 smallint check (pick4 between 0 and 1),
  created_at timestamptz not null default now(),
  -- 한 자리에는 장식 하나만
  constraint ornaments_one_per_slot unique (village_id, slot),
  -- 앞 단계를 고르지 않고 뒤 단계만 고를 수는 없습니다
  constraint ornaments_picks_in_order check (
    (pick3 is null or pick2 is not null) and (pick4 is null or pick3 is not null)
  )
);
create index ornaments_village_user_idx on public.ornaments (village_id, user_id);

-- 화면에서 표를 직접 읽거나 고칠 수 없게 합니다 (보안 규칙을 켜고 허용 규칙은 하나도 두지 않음).
-- 읽기·쓰기는 아래 함수로만 합니다. 표를 직접 읽으면 user_id(누가 달았는지)가 보이기 때문입니다.
alter table public.ornaments enable row level security;
revoke all on public.ornaments from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. 계산 도우미
-- ---------------------------------------------------------------------------

/** 얻은 단계(0~4). ⚠️ 화면 쪽 짝: lib/decor/ornaments.ts 의 earnedStage·lettersForStage */
create function private.ornament_stage(p_written int, p_m int)
returns int
language sql immutable set search_path = ''
as $$
  select case
    when coalesce(p_written, 0) <= 0 or coalesce(p_m, 0) <= 0 then 0
    else (
      -- 반올림(a ÷ 3) = 내림((2a + 3) ÷ 6). 정수끼리 나누면 내림이 됩니다
      select count(*)::int from generate_series(1, 4) as s
      where p_written >= 1 + (2 * (s - 1) * (p_m - 1) + 3) / 6
    )
  end;
$$;

/** 이 마을에서 한 사람이 써야 하는 개수(M)와 한 사람 몫. ⚠️ 화면 쪽 짝: itemsToWrite·shareOf */
create function private.ornament_rules(p_village uuid)
returns table (m int, share int)
language sql stable security definer set search_path = ''
as $$
  select
    case when v.kind = 'couple' then 5 else greatest(b.base - 1, 0) end,
    case when b.base < 2 then 0 else 40 / b.base end
  from public.villages v
  cross join lateral (
    select case when v.kind = 'couple' then 2
      else greatest(v.capacity, (select count(*)::int from public.residents r where r.village_id = v.id)) end as base
  ) b
  where v.id = p_village;
$$;

/** 이 주민이 이 마을에서 지금까지 쓴 개수 (삭제하지 않은 편지 + 커플 마을이면 질문지 답) */
create function private.ornament_written(p_village uuid, p_user uuid)
returns int
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::int from public.letters l
      where l.village_id = p_village and l.sender_id = p_user and l.deleted_at is null)
    + (select case when v.kind = 'couple'
        then (select count(*)::int from public.couple_answers a where a.village_id = p_village and a.author_id = p_user)
        else 0 end
       from public.villages v where v.id = p_village);
$$;

revoke execute on function private.ornament_stage(int, int) from public, anon, authenticated;
revoke execute on function private.ornament_rules(uuid) from public, anon, authenticated;
revoke execute on function private.ornament_written(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. 읽기: 마을의 장식 목록
-- ---------------------------------------------------------------------------
-- stage  = 화면에 보이는 단계: 얻은 단계까지만, 그리고 무늬를 고른 만큼만 오릅니다 (화면 쪽 짝: shownStage)
-- earned = 얻은 단계. 내 장식에만 채워 줍니다 (무늬를 고를 차례인지 화면이 알 수 있게). 남의 장식은 비워 둡니다
-- mine   = 내가 단 장식인지. user_id 는 어디에도 내보내지 않습니다
create function public.village_ornaments(p_village uuid)
returns table (slot int, kind text, color text, stage int, pick2 int, pick3 int, pick4 int, mine boolean, earned int)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_m int;
begin
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  select r.m into v_m from private.ornament_rules(p_village) r;

  return query
  select
    o.slot::int, o.kind, o.color,
    least(w.earned, 1 + (o.pick2 is not null)::int + (o.pick3 is not null)::int + (o.pick4 is not null)::int),
    o.pick2::int, o.pick3::int, o.pick4::int,
    o.user_id = v_uid,
    case when o.user_id = v_uid then w.earned end
  from public.ornaments o
  join lateral (
    select private.ornament_stage(private.ornament_written(p_village, o.user_id), v_m) as earned
  ) w on true
  where o.village_id = p_village
  -- 자리 번호 순으로 돌려줍니다 (단 순서가 드러나지 않게)
  order by o.slot;
end;
$$;

revoke execute on function public.village_ornaments(uuid) from public, anon;
grant execute on function public.village_ornaments(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. 쓰기: 장식 달기
-- ---------------------------------------------------------------------------
-- p_designs: [{"kind": "bauble", "color": "red"}, …] 디자인 1~3개 (몫이 3개보다 적으면 몫만큼까지)
-- 내 몫을 디자인에 고르게 나눠, 빈 자리 가운데 번호가 작은 것부터 번갈아 답니다.
-- 돌려주는 값: 새로 단 장식의 개수
create function public.hang_ornaments(p_village uuid, p_designs jsonb)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_share int;
  v_designs int;
  v_free int[];
  v_count int;
  v_kind text;
  v_color text;
begin
  if v_uid is null or not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;

  -- for update: 두 사람이 동시에 달아도 같은 자리를 받지 않게 마을 줄을 잠깐 잠급니다
  perform 1 from public.villages v where v.id = p_village for update;

  if private.ornament_written(p_village, v_uid) < 1 then
    raise exception 'no_letter_yet';
  end if;
  if exists (select 1 from public.ornaments o where o.village_id = p_village and o.user_id = v_uid) then
    raise exception 'already_hung';
  end if;

  select r.share into v_share from private.ornament_rules(p_village) r;
  -- 빈 자리 (번호가 작은 것부터). 정원보다 주민이 늘어 자리가 모자라면 남은 자리만큼만 답니다
  select coalesce(array_agg(s order by s), '{}') into v_free
    from generate_series(0, 39) as s
    where not exists (select 1 from public.ornaments o where o.village_id = p_village and o.slot = s);
  v_count := least(coalesce(v_share, 0), coalesce(array_length(v_free, 1), 0));
  if v_count < 1 then
    raise exception 'no_slot';
  end if;

  if p_designs is null or jsonb_typeof(p_designs) <> 'array' then
    raise exception 'invalid_design';
  end if;
  v_designs := jsonb_array_length(p_designs);
  if v_designs < 1 or v_designs > least(3, v_count) then
    raise exception 'invalid_design';
  end if;

  -- k번째 장식은 (k를 디자인 수로 나눈 나머지)번째 디자인: 남는 몫이 앞 디자인부터 하나씩 더 갑니다
  for k in 0 .. v_count - 1 loop
    v_kind := p_designs -> (k % v_designs) ->> 'kind';
    v_color := p_designs -> (k % v_designs) ->> 'color';
    if v_kind is null or v_color is null then
      raise exception 'invalid_design';
    end if;
    -- 종류·색이 목록에 없는 값이면 표의 check 가 막습니다
    insert into public.ornaments (village_id, user_id, slot, kind, color)
    values (p_village, v_uid, v_free[k + 1], v_kind, v_color);
  end loop;

  return v_count;
exception
  when check_violation then
    raise exception 'invalid_design';
end;
$$;

revoke execute on function public.hang_ornaments(uuid, jsonb) from public, anon;
grant execute on function public.hang_ornaments(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. 쓰기: 단계가 올랐을 때 무늬 고르기
-- ---------------------------------------------------------------------------
-- p_stage: 2·3·4 가운데 이번에 고르는 단계, p_pick: 고른 번호 (쿠키의 3단계만 0~2, 나머지는 0~1)
-- 내가 단 그 종류의 장식 전부에 적용합니다. 한 번 고르면 바꿀 수 없습니다.
create function public.pick_ornament_upgrade(p_village uuid, p_kind text, p_stage int, p_pick int)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_m int;
  v_max int;
  v_row public.ornaments;
begin
  if v_uid is null or not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  -- 고를 수 있는 가장 큰 번호: 쿠키의 3단계(옷 세 벌)만 2, 나머지는 1
  v_max := case when p_kind = 'cookie' and p_stage = 3 then 2 else 1 end;
  if p_stage is null or p_stage not between 2 and 4 or p_pick is null or p_pick < 0 or p_pick > v_max then
    raise exception 'invalid_pick';
  end if;

  -- 내 그 종류 장식 한 줄을 봅니다 (같은 종류는 언제나 같은 값이므로 하나만 봐도 됩니다)
  select o.* into v_row from public.ornaments o
    where o.village_id = p_village and o.user_id = v_uid and o.kind = p_kind
    limit 1 for update;
  if v_row.id is null then
    raise exception 'no_ornament';
  end if;

  select r.m into v_m from private.ornament_rules(p_village) r;
  if private.ornament_stage(private.ornament_written(p_village, v_uid), v_m) < p_stage then
    raise exception 'stage_not_earned';
  end if;

  -- 앞 단계를 먼저 골라야 하고, 이미 고른 단계는 다시 고를 수 없습니다
  if (p_stage = 2 and v_row.pick2 is not null)
     or (p_stage = 3 and (v_row.pick2 is null or v_row.pick3 is not null))
     or (p_stage = 4 and (v_row.pick3 is null or v_row.pick4 is not null)) then
    raise exception 'pick_out_of_order';
  end if;

  update public.ornaments o
     set pick2 = case when p_stage = 2 then p_pick else o.pick2 end,
         pick3 = case when p_stage = 3 then p_pick else o.pick3 end,
         pick4 = case when p_stage = 4 then p_pick else o.pick4 end
   where o.village_id = p_village and o.user_id = v_uid and o.kind = p_kind;
end;
$$;

revoke execute on function public.pick_ornament_upgrade(uuid, text, int, int) from public, anon;
grant execute on function public.pick_ornament_upgrade(uuid, text, int, int) to authenticated;

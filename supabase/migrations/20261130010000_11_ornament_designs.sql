-- 11. 트리 장식: "주민이 자기 몫을 다는 방식"을 그만두고, "누구나 눌러서 디자인을 바꾸는 방식"으로 바꿉니다 (11.30 사용자 결정, Task 027)
--
-- 새 규칙
--  - 장식은 예전처럼 마을 진행률에 따라 자동으로 달립니다 (화면이 계산. lib/decor/treeOrnaments.ts)
--  - 주민 누구나 트리의 장식을 눌러 종류·색·무늬를 바꿀 수 있습니다. 바꾼 것만 이 표에 저장합니다 (자리 번호 → 종류·색·무늬)
--  - 장식은 마을 진행률 50·80·100%에 2·3·4단계로 화려해지고, 그 단계의 무늬(pick2·pick3·pick4)를 고를 수 있게 됩니다.
--    아직 열리지 않은 단계의 무늬 값도 함께 저장해 둡니다(그 단계가 되면 그대로 보입니다)
--  - 누가 바꿨는지는 저장하지 않습니다
--
-- 10번 파일에서 만든 것 가운데 이제 쓰지 않는 것(달기·무늬 고르기 함수, 단계 계산, ornaments 표)을 지우고 새로 만듭니다.
-- ⚠️ ornaments 표를 지웁니다. 적용 시점에 저장된 장식은 0개였습니다(기능을 배포하기 전).

drop function if exists public.hang_ornaments(uuid, jsonb);
drop function if exists public.pick_ornament_upgrade(uuid, text, int, int);
drop function if exists public.village_ornaments(uuid);
drop function if exists private.ornament_written(uuid, uuid);
drop function if exists private.ornament_rules(uuid);
drop function if exists private.ornament_stage(int, int);
drop table if exists public.ornaments;

create table public.ornament_designs (
  village_id uuid not null references public.villages (id) on delete cascade,
  -- 트리의 자리 번호. ⚠️ 화면 쪽 값: lib/village/treeSlots.ts 의 TREE_SLOTS (40자리, 순서를 바꾸면 안 됩니다)
  slot smallint not null check (slot between 0 and 39),
  -- 장식 종류. ⚠️ 화면 쪽 값: lib/decor/ornamentKinds.ts 의 ORNAMENT_KINDS
  kind text not null check (kind in ('bauble', 'yellow_bell', 'stocking', 'candy_cane', 'snowflake', 'cookie')),
  -- 색. ⚠️ 화면 쪽 값: lib/decor/ornamentColors.ts 의 ORNAMENT_COLORS (캐릭터 옷 색에서 크림색을 뺀 9가지)
  color text not null check (color in ('red', 'pink', 'yellow', 'green', 'sky', 'navy', 'purple', 'brown', 'black')),
  -- 2·3·4단계의 무늬 번호. ⚠️ 화면 쪽 값: lib/decor/ornamentKinds.ts 의 PICK_COUNTS (쿠키의 3단계만 0~2, 나머지는 0~1)
  pick2 smallint not null default 0 check (pick2 between 0 and 1),
  pick3 smallint not null default 0 check (pick3 between 0 and 2),
  pick4 smallint not null default 0 check (pick4 between 0 and 1),
  constraint ornament_designs_pick3_by_kind check (pick3 <= 1 or kind = 'cookie'),
  updated_at timestamptz not null default now(),
  -- 한 자리에는 디자인 하나만
  primary key (village_id, slot)
);

-- 화면에서 표를 직접 읽거나 고칠 수 없게 합니다 (보안 규칙을 켜고 허용 규칙은 두지 않음). 읽기·쓰기는 아래 함수로만 합니다
alter table public.ornament_designs enable row level security;
revoke all on public.ornament_designs from public, anon, authenticated;

/** 읽기: 이 마을에서 주민들이 바꾼 디자인 (바꾸지 않은 자리는 들어 있지 않습니다) */
create function public.village_ornaments(p_village uuid)
returns table (slot int, kind text, color text, pick2 int, pick3 int, pick4 int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  return query
  select d.slot::int, d.kind, d.color, d.pick2::int, d.pick3::int, d.pick4::int
  from public.ornament_designs d
  where d.village_id = p_village
  order by d.slot;
end;
$$;

revoke execute on function public.village_ornaments(uuid) from public, anon;
grant execute on function public.village_ornaments(uuid) to authenticated;

/** 쓰기: 한 자리의 디자인을 바꿉니다. 그 마을의 주민이면 누구나, 몇 번이든 바꿀 수 있습니다 (나중에 바꾼 것이 남습니다) */
create function public.set_ornament_design(p_village uuid, p_slot int, p_kind text, p_color text, p_pick2 int, p_pick3 int, p_pick4 int)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  if p_slot is null or p_slot not between 0 and 39 or p_kind is null or p_color is null
     or p_pick2 is null or p_pick3 is null or p_pick4 is null then
    raise exception 'invalid_design';
  end if;
  -- 종류·색·무늬가 목록에 없는 값이면 표의 check 가 막습니다
  insert into public.ornament_designs (village_id, slot, kind, color, pick2, pick3, pick4)
  values (p_village, p_slot, p_kind, p_color, p_pick2, p_pick3, p_pick4)
  on conflict (village_id, slot) do update
    set kind = excluded.kind, color = excluded.color,
        pick2 = excluded.pick2, pick3 = excluded.pick3, pick4 = excluded.pick4, updated_at = now();
exception
  when check_violation then
    raise exception 'invalid_design';
end;
$$;

revoke execute on function public.set_ornament_design(uuid, int, text, text, int, int, int) from public, anon;
grant execute on function public.set_ornament_design(uuid, int, text, text, int, int, int) to authenticated;

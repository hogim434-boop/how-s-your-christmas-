-- 20. 마을 이름 바꾸기 (12.3 사용자 요청, 로드맵 Task 032)
--
-- 마을을 만든 사람이 아니어도, 그 마을 주민이면 누구나 마을 이름을 바꿀 수 있습니다.
--
-- 💡 표에 "고치기 권한"을 바로 열지 않고 함수(rename_village)로만 바꾸게 합니다.
--    표 권한을 열면 이름 말고 다른 칸(정원·장식 단계 등)까지 건드리려 할 수 있기 때문입니다.
--    함수는 "주민인지 확인 → 이름만 고치기"만 합니다.
-- 💡 이름 길이(1~20자) 검사 제약(villages_name_check)은 01 파일에 이미 있습니다.
--    ⚠️ 화면 쪽 값: lib/villages/rules.ts의 VILLAGE_NAME_MAX

-- ---------------------------------------------------------------------------
-- 1. 마지막으로 이름을 바꾼 사람 (다른 주민 화면에 "누가 바꿨어요" 안내를 띄우는 데 씁니다)
-- ---------------------------------------------------------------------------
alter table public.villages
  add column name_changed_by uuid references public.users (id) on delete set null;

comment on column public.villages.name_changed_by is '마지막으로 마을 이름을 바꾼 사람. 한 번도 안 바꿨으면 비어 있음';

-- 다른 칸처럼 주민이 읽을 수 있게 엽니다 (읽기 규칙 "주민만 마을 읽기"는 03 파일에 이미 있습니다)
grant select (name_changed_by) on public.villages to authenticated;

-- ---------------------------------------------------------------------------
-- 2. 마을 이름 바꾸기 함수
-- ---------------------------------------------------------------------------
create function public.rename_village(p_village uuid, p_name text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
begin
  -- 로그인한 그 마을 주민만 (만든 사람이 아니어도 됩니다)
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  -- 앞뒤 띄어쓰기를 뺀 뒤 1~20자
  if char_length(v_name) < 1 or char_length(v_name) > 20 then
    raise exception 'invalid_name';
  end if;

  update public.villages v
     set name = v_name,
         name_changed_by = (select auth.uid())
   where v.id = p_village;

  return v_name;
end;
$$;

revoke execute on function public.rename_village(uuid, text) from public, anon;
grant execute on function public.rename_village(uuid, text) to authenticated;

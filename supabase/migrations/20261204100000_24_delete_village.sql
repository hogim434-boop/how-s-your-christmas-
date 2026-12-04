-- 24. 마을 삭제 (12.4 사용자 요청)
--
-- 그 마을의 주민이면 누구나(만든 사람이 아니어도) 마을을 지울 수 있습니다.
-- 대신 화면에서 "다른 주민들에게 허락을 받았나요?" 경고를 보여 주고, 확인해야만 지웁니다.
--
-- 💡 표에 "지우기 권한"을 바로 열지 않고 함수(delete_village)로만 지우게 합니다.
--    함수는 "주민인지 확인 → 그 마을 한 줄 지우기"만 합니다. (20 파일 rename_village와 같은 방식)
-- 💡 마을에 딸린 주민·편지·질문지 답·장식·스토리 편지 등은 모두 "on delete cascade"로 묶여 있어서
--    마을 한 줄을 지우면 데이터베이스가 함께 지워 줍니다. (12.4 실제 데이터베이스에서 8개 표 모두 확인)
-- ⚠️ 지운 마을은 되돌릴 수 없습니다.

create function public.delete_village(p_village uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- 로그인한 그 마을 주민만
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;

  delete from public.villages v where v.id = p_village;
end;
$$;

revoke execute on function public.delete_village(uuid) from public, anon;
grant execute on function public.delete_village(uuid) to authenticated;

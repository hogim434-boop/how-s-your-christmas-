-- 34. 계정 삭제(탈퇴) 준비 (12.5 사용자 요청)
--
-- 계정을 지우면(auth.users 한 줄 삭제) public.users → 주민·편지·질문지 답·카카오 토큰 등이
-- "on delete cascade"로 함께 지워집니다.
-- ⚠️ 단 하나, villages.created_by(마을을 만든 사람)에는 지우기 규칙이 없어서
--    마을을 만든 적 있는 사람은 그대로 지우면 오류가 납니다.
--    그래서 계정을 지우기 "직전에" 아래 함수로 정리합니다. (12.5 사용자 결정)
--     - 다른 주민이 있는 마을: 가장 먼저 들어온 주민이 새 "만든 사람"이 됩니다 (정원 바꾸기 권한도 넘어감)
--     - 혼자뿐인 마을: 마을을 함께 지웁니다 (딸린 데이터는 cascade)
--
-- 💡 created_by는 평소 트리거(villages_before_update)가 바꾸지 못하게 막고 있습니다.
--    27 파일의 "정원 줄이기 허용 표시"와 같은 방식으로, 이 함수 안에서만 잠깐 켜는
--    "만든 사람 넘기기 허용 표시"(hyc.allow_creator_transfer)가 있을 때만 바꿀 수 있게 합니다.
-- 🔒 이 함수는 남의 id를 넣어 부를 수 있으므로 서버(비밀 키, service_role)만 부를 수 있습니다.
--    서버(app/account/actions.ts)가 로그인 정보로 본인 id를 확인한 뒤에만 부릅니다.

-- ---------------------------------------------------------------------------
-- 1. 마을 트리거: "만든 사람" 바꾸기는 넘기기 함수 안에서만 허용
-- ---------------------------------------------------------------------------
create or replace function private.villages_before_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.kind is distinct from old.kind then
    raise exception 'kind_locked';
  end if;
  if new.invite_code is distinct from old.invite_code then
    raise exception 'locked_column';
  end if;
  -- current_setting(이름, true): 표시가 없으면 오류 대신 빈 값(null)을 돌려줍니다
  if new.created_by is distinct from old.created_by
     and current_setting('hyc.allow_creator_transfer', true) is distinct from 'on' then
    raise exception 'locked_column';
  end if;
  if new.capacity < old.capacity
     and current_setting('hyc.allow_capacity_shrink', true) is distinct from 'on' then
    raise exception 'capacity_cannot_shrink';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. 탈퇴 준비 함수: 내가 만든 마을을 넘기거나 지웁니다
-- ---------------------------------------------------------------------------
create function public.prepare_account_deletion(p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_village uuid;
  v_next uuid;
begin
  -- 이 요청(트랜잭션) 안에서만 "만든 사람 넘기기"를 허용합니다 (끝나면 저절로 꺼짐)
  perform set_config('hyc.allow_creator_transfer', 'on', true);

  -- for update: 처리하는 동안 같은 마을 줄을 다른 요청이 바꾸지 못하게 잠깐 잠급니다
  for v_village in
    select v.id from public.villages v where v.created_by = p_user for update
  loop
    -- 나를 뺀 주민 중 가장 먼저 들어온 사람
    select r.user_id into v_next
      from public.residents r
     where r.village_id = v_village and r.user_id <> p_user
     order by r.joined_at asc
     limit 1;

    if v_next is null then
      delete from public.villages v where v.id = v_village;
    else
      update public.villages v set created_by = v_next where v.id = v_village;
    end if;
  end loop;
end;
$$;

revoke execute on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;

-- ============================================================================
-- 23. 내 집 꾸미기 편지 수에 "마을 사람 편지"와 "내가 사는 모든 마을의 편지"를 함께 셉니다 + 단계 기준 3·5·7·9·10 [12.4 결정]
-- ============================================================================
--
-- 💡 왜 바꾸나요?
--   지금까지 집 단계는 마을 밖 편지(스토리 링크로 받은 편지, guest_letters)만 셌습니다.
--   그러면 친구 집을 꾸며 주고 싶은 마을 사람이 마을 편지를 쓰고 나서 스토리 링크로 "한 번 더" 써야 했습니다.
--   → 받은 편지 수 = 마을 밖 편지 + 마을 사람 편지(letters, 지우지 않은 것)로 바꿉니다.
--   → 단계 기준도 1·3·5·7·10통에서 3·5·7·9·10통으로 바꿉니다 (12.4 사용자 결정).
--   → 여러 마을에 사는 사람은 "지금 살고 있는 모든 마을"에서 받은 편지를 합쳐 셉니다 (12.4 사용자 결정).
--     그래서 한 사람의 집 단계는 어느 마을에서 보든 같습니다. (떠난 마을의 편지는 세지 않습니다)
--   → 커플 마을의 질문지 답은 세지 않습니다 (12.4 사용자 결정). 질문지 답은 letters가 아닌 다른 표에 있어서
--     letters만 세면 자연히 빠집니다. 커플 마을의 마지막 편지 1통은 진짜 편지라 셉니다.
--
-- 💡 지키는 규칙
--   - 마을 편지를 지우면(숨기면) 개수에서 빠집니다. 마을 진행률과 같은 규칙이라, 드물게 집 단계가 내려갈 수 있습니다.
--   - 받은 개수는 여전히 본인만 압니다. 다른 주민에게는 "집 단계"만 알려 줍니다.
--   - 마을 편지를 쓰거나 지우면 화면이 진행 알림(PROGRESS_EVENT)을 보내고, 받은 주민들이 집 단계를 다시 읽습니다.
--     그래서 letters 표에는 새 알림 장치를 두지 않습니다 (lib/village/useLiveWalk.ts).
--   - 실시간 알림은 편지가 온 그 마을에만 갑니다. 같은 사람이 사는 다른 마을에서는 다음에 마을을 열 때 오른 단계가 보입니다.
--   - 이미 운영에 적용된 21·22번 파일은 고치지 않고, 바뀌는 함수만 여기서 다시 만듭니다(create or replace).
--     create or replace는 원래 실행 권한을 그대로 유지합니다.
--
-- ⚠️ 화면 쪽 짝
--   - 단계 기준 3·5·7·9·10: lib/guest/levels.ts의 GUEST_LEVEL_THRESHOLDS
--   - 내 받은 편지 수: lib/guest/store.ts의 fetchMyHouseLetterCount (my_house_letter_count)

-- ---------------------------------------------------------------------------
-- 1. 단계 계산: 받은 편지 수 → 집 단계 0~5 (3·5·7·9·10통)
-- ---------------------------------------------------------------------------
create or replace function private.guest_level(p_count int)
returns int
language sql immutable set search_path = ''
as $$
  select case
    when p_count >= 10 then 5
    when p_count >= 9 then 4
    when p_count >= 7 then 3
    when p_count >= 5 then 2
    when p_count >= 3 then 1
    else 0
  end;
$$;

-- ---------------------------------------------------------------------------
-- 2. 한 사람이 받은 편지 수 = 지금 사는 모든 마을의 (마을 밖 편지 + 지우지 않은 마을 편지)
--    residents와 이어 붙여, 지금도 주민인 마을의 편지만 셉니다
-- ---------------------------------------------------------------------------
create function private.house_letter_count(p_user uuid)
returns int
language sql stable security definer set search_path = ''
as $$
  select
    (select count(*)::int from public.guest_letters g
      join public.residents r on r.village_id = g.village_id and r.user_id = g.recipient_id
      where g.recipient_id = p_user)
    + (select count(*)::int from public.letters l
      join public.residents r on r.village_id = l.village_id and r.user_id = l.recipient_id
      where l.recipient_id = p_user and l.deleted_at is null);
$$;

-- ---------------------------------------------------------------------------
-- 3. 링크를 연 사람에게 보여 줄 정보: 집 단계를 새 개수로 (나머지는 21번과 같습니다)
-- ---------------------------------------------------------------------------
create or replace function public.story_target(p_code text)
returns table (recipient_name text, kind text, level int, closed boolean)
language sql stable security definer set search_path = ''
as $$
  select
    coalesce(r.nickname, u.name),
    v.kind,
    private.guest_level(private.house_letter_count(s.user_id)),
    now() >= private.unlock_time()
  from public.story_links s
  join public.villages v on v.id = s.village_id
  -- 받는 사람이 아직 그 마을 주민일 때만 (마을을 떠났으면 빈 결과 → 사용할 수 없는 링크)
  join public.residents r on r.village_id = s.village_id and r.user_id = s.user_id
  join public.users u on u.id = s.user_id
  where s.code = p_code;
$$;

-- ---------------------------------------------------------------------------
-- 4. 밖 편지 보내기: 보낸 뒤 돌려주는 단계를 새 개수로 (나머지는 22번과 같습니다)
-- ---------------------------------------------------------------------------
create or replace function public.send_guest_letter(p_code text, p_sender_name text, p_content text, p_paper text, p_client_hash text)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_village uuid;
  v_user uuid;
  v_recent int;
  v_today int;
begin
  -- for update: 같은 링크로 동시에 여러 통이 와도 한 통씩 차례로 세도록 링크 줄을 잠깐 잠급니다
  select s.village_id, s.user_id into v_village, v_user
    from public.story_links s
    where s.code = p_code
    for update;
  if v_village is null
     or not exists (select 1 from public.residents r where r.village_id = v_village and r.user_id = v_user) then
    raise exception 'invalid_story_code';
  end if;
  if now() >= private.unlock_time() then
    raise exception 'closed';
  end if;
  if p_sender_name is null or char_length(btrim(p_sender_name)) not between 1 and 20
     or p_content is null or char_length(btrim(p_content)) < 1 or char_length(p_content) > 500
     or p_paper is null or p_paper not in ('plain', 'snow', 'tree', 'knit', 'candy') then
    raise exception 'invalid_input';
  end if;

  select count(*)::int into v_recent from public.guest_letters g
    where g.client_hash = p_client_hash and g.village_id = v_village and g.recipient_id = v_user
      and g.created_at > now() - interval '10 minutes';
  select count(*)::int into v_today from public.guest_letters g
    where g.client_hash = p_client_hash and g.created_at > now() - interval '1 day';
  if v_recent >= 3 or v_today >= 20 then
    raise exception 'too_many';
  end if;

  insert into public.guest_letters (village_id, recipient_id, sender_name, content, paper, client_hash)
  values (v_village, v_user, btrim(p_sender_name), p_content, p_paper, p_client_hash);

  return private.guest_level(private.house_letter_count(v_user));
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. 마을 주민별 집 단계 (주민만): 주민마다 모든 마을에서 받은 편지로 단계를 셉니다. 개수는 돌려주지 않습니다
-- ---------------------------------------------------------------------------
create or replace function public.guest_house_levels(p_village uuid)
returns table (user_id uuid, level int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  return query
  select r.user_id, private.guest_level(private.house_letter_count(r.user_id))
  from public.residents r
  where r.village_id = p_village;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 실시간 알림: 밖 편지로 집 단계가 오르면 알립니다 (이전·이후 단계를 새 개수로 비교, 나머지는 21번과 같습니다)
-- ---------------------------------------------------------------------------
create or replace function private.guest_letters_after_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_count int := private.house_letter_count(new.recipient_id);
  v_level int := private.guest_level(v_count);
begin
  if v_level > private.guest_level(v_count - 1) then
    begin
      perform realtime.send(
        jsonb_build_object('u', new.recipient_id, 'lv', v_level),
        'g',
        'village:' || new.village_id::text,
        true
      );
    exception when others then
      null;
    end;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. 내가 받은 편지 수 (본인만, 내가 사는 모든 마을 합계): 내 집 이름표의 "💌 받은 통수/다음 단계 통수"에 씁니다
--    p_village는 "이 마을 주민인지" 확인에만 씁니다
-- ---------------------------------------------------------------------------
create function public.my_house_letter_count(p_village uuid)
returns int
language plpgsql stable security definer set search_path = ''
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
  return private.house_letter_count(v_uid);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. 실행 권한 (새로 만든 함수만. 다시 만든 함수는 원래 권한이 유지됩니다)
-- ---------------------------------------------------------------------------
revoke execute on function
  private.house_letter_count(uuid),
  public.my_house_letter_count(uuid)
from public, anon, authenticated;

grant execute on function public.my_house_letter_count(uuid) to authenticated;

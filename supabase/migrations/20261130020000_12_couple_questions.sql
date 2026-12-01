-- =============================================================================
-- 12. 커플 질문지 (로드맵 Task 018, D-14 확정 11.30)
-- =============================================================================
-- 규칙
--  - 질문 모음 20개: 1~10번 ⚡ 간단히 답하는 질문, 11~20번 ⏳ 생각하는 질문
--    (질문 문구는 화면 코드 lib/couple/questions.ts 와 i18n/messages.ts 에만 있고, 데이터베이스는 번호만 압니다)
--  - 커플 마을을 만들 때 ⚡ 5개 + ⏳ 4개를 무작위로 "한 번만" 뽑아 villages.couple_questions 에 저장합니다
--    💡 두 사람이 각자 휴대폰에서 뽑으면 서로 다른 질문을 받을 수 있어서, 데이터베이스가 한 번 뽑아 둡니다
--  - 두 사람이 같은 질문 9개에 답한 뒤, 마지막에 상대에게 편지 1통 (편지는 letters 표 그대로)
--  - 한 사람 10개(답 9 + 편지 1) × 2명 = 20개, 하나에 5%
--
-- 오류 이름 (화면이 읽어서 안내 문구로 바꿉니다)
--  - not_in_question_set: 이 마을에 뽑히지 않은 질문에 답하려 함
--  - questions_first: 커플 마을에서 질문 9개를 다 답하기 전에 편지를 쓰려 함

-- ---------------------------------------------------------------------------
-- 1. 마을에 뽑힌 질문 번호 칸
-- ---------------------------------------------------------------------------
alter table public.villages add column couple_questions int[];

comment on column public.villages.couple_questions is
  '커플 마을에 뽑힌 질문 번호 9개(⚡1~10 중 5개 + ⏳11~20 중 4개, 작은 번호부터). 친구 마을은 비어 있음';

-- 주민은 이 칸을 읽을 수 있어야 질문지를 보여 줄 수 있습니다 (villages 는 칸마다 읽기 권한을 줍니다)
grant select (couple_questions) on public.villages to authenticated;

/** 질문 번호 9개를 무작위로 뽑습니다: ⚡(1~10) 5개 + ⏳(11~20) 4개, 작은 번호부터 정렬 */
create function private.pick_couple_questions()
returns int[]
language sql volatile set search_path = ''
as $$
  select array_agg(n order by n)
  from (
    (select n from generate_series(1, 10) as n order by random() limit 5)
    union all
    (select n from generate_series(11, 20) as n order by random() limit 4)
  ) as picked(n);
$$;

revoke execute on function private.pick_couple_questions() from public, anon, authenticated;

-- 이미 있는 커플 마을도 질문을 뽑아 둡니다 (11.30 기준 운영에는 커플 마을이 없음)
update public.villages set couple_questions = private.pick_couple_questions()
where kind = 'couple' and couple_questions is null;

-- ---------------------------------------------------------------------------
-- 2. 마을 만들기: 커플 마을이면 질문을 뽑아 함께 저장
-- ---------------------------------------------------------------------------
create or replace function public.create_village(p_name text, p_kind text, p_capacity int default null)
returns public.villages
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_village public.villages;
  v_code text;
  v_capacity int;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;

  -- 커플 마을은 언제나 2명. 친구 마을은 3~30명 (비워 두면 3명: 옛 화면 호환)
  if p_kind = 'couple' then
    v_capacity := 2;
  else
    v_capacity := coalesce(p_capacity, 3);
    if v_capacity < 3 or v_capacity > 30 then
      raise exception 'invalid_capacity';
    end if;
  end if;

  -- 초대 코드: 헷갈리는 글자(0·O·1·l·I)를 뺀 글자 중 무작위 12자. 겹치면 다시 뽑습니다
  loop
    select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '')
      into v_code
      from generate_series(1, 12);
    exit when not exists (select 1 from public.villages v where v.invite_code = v_code);
  end loop;

  insert into public.villages (name, kind, invite_code, created_by, capacity, couple_questions)
  values (
    btrim(p_name), p_kind, v_code, v_uid, v_capacity,
    case when p_kind = 'couple' then private.pick_couple_questions() end
  )
  returning * into v_village;

  insert into public.residents (village_id, user_id) values (v_village.id, v_uid);

  return v_village;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. 질문지 답: 질문 번호 1~20, 그리고 이 마을에 뽑힌 질문만
-- ---------------------------------------------------------------------------
alter table public.couple_answers drop constraint couple_answers_question_no_check;
alter table public.couple_answers add constraint couple_answers_question_no_check
  check (question_no between 1 and 20);

create or replace function private.couple_answers_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.unlock_at := private.unlock_time();
  new.created_at := now();
  if not exists (select 1 from public.villages v where v.id = new.village_id and v.kind = 'couple') then
    raise exception 'not_couple_village';
  end if;
  if not exists (select 1 from public.residents r where r.village_id = new.village_id and r.user_id = new.author_id) then
    raise exception 'not_resident';
  end if;
  -- 이 마을에 뽑힌 질문 9개 중 하나여야 합니다
  if not exists (
    select 1 from public.villages v
    where v.id = new.village_id and new.question_no = any (v.couple_questions)
  ) then
    raise exception 'not_in_question_set';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. 커플 마을 편지는 질문을 다 답한 뒤에만 ("편지는 마지막에")
-- ---------------------------------------------------------------------------
create or replace function private.letters_before_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_kind text;
  v_questions int[];
begin
  new.unlock_at := private.unlock_time();
  new.created_at := now();
  new.edited_at := null;
  new.deleted_at := null;
  new.opened_at := null;

  if not exists (select 1 from public.residents r where r.village_id = new.village_id and r.user_id = new.sender_id)
     or not exists (select 1 from public.residents r where r.village_id = new.village_id and r.user_id = new.recipient_id) then
    raise exception 'not_resident';
  end if;

  -- 커플 마을: 보낸 사람이 뽑힌 질문을 모두 답했어야 편지를 쓸 수 있습니다
  select v.kind, v.couple_questions into v_kind, v_questions from public.villages v where v.id = new.village_id;
  if v_kind = 'couple' and (
    select count(*) from public.couple_answers a
    where a.village_id = new.village_id and a.author_id = new.sender_id
  ) < coalesce(array_length(v_questions, 1), 0) then
    raise exception 'questions_first';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. 장식 단계 계산: 커플 마을은 20개가 100% (하나에 5%)
-- ---------------------------------------------------------------------------
-- ⚠️ 화면 쪽 짝: lib/decor/decorTable.ts 의 COUPLE_TOTAL_ITEMS(20). 규칙을 바꿀 때 함께 고칩니다.
create or replace function private.decor_level(p_kind text, p_residents int, p_done int, p_capacity int)
returns int
language sql immutable set search_path = ''
as $$
  select case
    when p_kind = 'couple' then
      case when p_residents = 2 then least(10, greatest(p_done, 0) * 10 / 20) else 0 end
    when greatest(p_residents, coalesce(p_capacity, 0)) < 2 then 0
    else least(10, greatest(p_done, 0) * 10
      / (greatest(p_residents, coalesce(p_capacity, 0)) * (greatest(p_residents, coalesce(p_capacity, 0)) - 1)))
  end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 답이 들어오면 최고 장식 단계 기록도 올립니다 (05 파일에서 Task 018로 미뤄 둔 일)
-- ---------------------------------------------------------------------------
-- 💡 답은 지울 수 없고(삭제 권한 없음), 내용만 고치면 개수가 그대로라 "새로 들어올 때"만 셉니다
create function private.couple_answers_after_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.refresh_village_peak(new.village_id);
  return null;
end;
$$;

create trigger couple_answers_after_insert
  after insert on public.couple_answers
  for each row execute function private.couple_answers_after_insert();

-- 트리거만 부르는 도우미들입니다. 로그인한 사람이 직접 부를 수 없게 합니다
revoke execute on function
  private.couple_answers_after_insert(),
  private.couple_answers_before_insert(),
  private.letters_before_insert(),
  private.decor_level(text, int, int, int)
from public, anon, authenticated;

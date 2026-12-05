-- =============================================================================
-- 35. 커플 질문지에 질문 3개 추가 (12.5)
-- =============================================================================
--  - 21번 ⚡ 상대 이름 앞에 붙일 별명 (글로 적기)
--  - 22번 ⚡ 🎲 크리스마스 선물: 미리 말해서 받기 vs 깜짝 선물
--  - 23번 ⏳ 썸 탈 때 가장 많이 했던 플러팅 (글로 적기)
--  질문 문구는 i18n/messages.ts, 종류(⚡·⏳·🎲)는 lib/couple/questions.ts 에 있고 아래 번호 목록과 같아야 합니다.
--  이미 만든 마을의 뽑힌 질문은 그대로이고, 새로 만드는 커플 마을부터 새 질문이 뽑힐 수 있습니다.

-- 1. 질문 뽑기: ⚡(1~10·21·22) 중 5개 + ⏳(11~20·23) 중 4개, 작은 번호부터 정렬
create or replace function private.pick_couple_questions()
returns int[]
language sql volatile set search_path = ''
as $$
  select array_agg(n order by n)
  from (
    (select n from unnest(array[1,2,3,4,5,6,7,8,9,10,21,22]) as n order by random() limit 5)
    union all
    (select n from unnest(array[11,12,13,14,15,16,17,18,19,20,23]) as n order by random() limit 4)
  ) as picked(n);
$$;

revoke execute on function private.pick_couple_questions() from public, anon, authenticated;

-- 2. 답의 질문 번호 범위: 1~23
alter table public.couple_answers drop constraint couple_answers_question_no_check;
alter table public.couple_answers add constraint couple_answers_question_no_check
  check (question_no between 1 and 23);

comment on column public.villages.couple_questions is
  '커플 마을에 뽑힌 질문 번호 9개(⚡1~10·21·22 중 5개 + ⏳11~20·23 중 4개, 작은 번호부터). 친구 마을은 비어 있음';

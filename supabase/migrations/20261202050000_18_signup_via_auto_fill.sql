-- ============================================================================
-- 18. 가입 경로·초대받은 마을을 DB가 스스로 적기 (12.2)
-- ============================================================================
--
-- 💡 왜 만들었나요?
--    17번에서 칸은 만들었지만, 값을 적는 앱 코드(ensureUser)가 배포되기 전이라
--    새로 가입한 사람은 가입경로가 비어 있었습니다.
--    앱 코드와 상관없이, "마을에 처음 들어가는 순간" DB가 알아서 적도록 트리거를 둡니다.
--
-- 💡 규칙 (17번의 추측 규칙과 같음)
--    - 처음 들어간 마을이 "남이 만든 마을"  → 초대링크 (남의 마을은 초대 코드 없이 못 들어가므로 확실)
--    - 처음 들어간 마을이 "내가 만든 마을"  → 첫화면
--    - 이미 가입경로가 적혀 있으면(앱 코드가 먼저 적었으면) 건드리지 않습니다
--
-- 💡 트리거(trigger): 표에 줄이 생길 때마다 자동으로 실행되는 작은 함수입니다.
--    security definer: 이 함수는 만든 사람(관리자) 권한으로 돌아서, users 표 잠금(RLS)에 막히지 않습니다.

create or replace function public.fill_signup_via_on_first_join()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creator uuid;
  v_code text;
begin
  -- 사람이 아닌 줄(user_id 없음)은 넘어갑니다
  if new.user_id is null then
    return new;
  end if;

  select v.created_by, v.invite_code into v_creator, v_code
  from public.villages v
  where v.id = new.village_id;

  -- signup_via is null 인 사람만 적습니다 → "처음 들어간 마을" 기준이 됩니다
  update public.users u
  set signup_via = case when v_creator is distinct from new.user_id then 'invite' else 'direct' end,
      signup_invite_code = case when v_creator is distinct from new.user_id then v_code end,
      signup_via_estimated = false
  where u.id = new.user_id
    and u.signup_via is null;

  return new;
end;
$$;

-- 브라우저에서 이 함수를 직접 부르지 못하게 막습니다 (트리거로만 쓰임)
revoke all on function public.fill_signup_via_on_first_join() from public, anon, authenticated;

drop trigger if exists residents_fill_signup_via on public.residents;
create trigger residents_fill_signup_via
after insert on public.residents
for each row execute function public.fill_signup_via_on_first_join();

-- ── 이미 비어 있는 사람들(오늘 가입자 등)을 같은 규칙으로 지금 채우기 ──────────
with first_res as (
  select distinct on (r.user_id) r.user_id, v.created_by, v.invite_code
  from public.residents r
  join public.villages v on v.id = r.village_id
  where r.user_id is not null
  order by r.user_id, r.joined_at
)
update public.users u
set signup_via = case when f.created_by is distinct from u.id then 'invite' else 'direct' end,
    signup_invite_code = case when f.created_by is distinct from u.id then f.invite_code end,
    signup_via_estimated = false
from first_res f
where f.user_id = u.id
  and u.signup_via is null;

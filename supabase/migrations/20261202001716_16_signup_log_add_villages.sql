-- ============================================================================
-- 16. 가입·로그인 기록에 "소속 마을" 칸 더하기 (12.2)
-- ============================================================================
--
-- 💡 왜 바꾸나요?
--    13번 signup_log 만으로는 "이 사람이 어느 마을에 있는지"를 알 수 없어서,
--    village_members(15번)를 따로 열어 이름을 맞춰 봐야 했습니다.
--    그래서 한 줄에 마을 수와 소속 마을 이름들을 같이 보여 줍니다.
--
-- 💡 한 사람이 여러 마을에 있을 수 있으므로, 마을 이름을 쉼표로 이어 붙여 한 칸에 담습니다.
--    string_agg: 여러 줄의 글자를 하나로 이어 붙이는 함수. 들어온 순서(joined_at)대로 붙입니다.
--    마을이 없는 사람은 마을수 0, 소속마을 칸은 비어 있습니다.
--
-- ⚠️ create or replace view 는 기존 권한(브라우저에서 못 읽게 막은 것)을 그대로 유지합니다.
--    새 칸은 맨 뒤에만 붙일 수 있어서(뷰 규칙) 마을수·소속마을을 마지막에 둡니다.

create or replace view private.signup_log as
select u.name as "이름",
  u.auth_provider as "가입방법",
  to_char(u.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "가입시각",
  to_char(a.last_sign_in_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "마지막로그인",
  (select count(*) from public.residents r where r.user_id = u.id) as "마을수",
  (select string_agg(v.name, ', ' order by r.joined_at)
     from public.residents r join public.villages v on v.id = r.village_id
    where r.user_id = u.id) as "소속마을"
from public.users u
join auth.users a on a.id = u.id
order by u.created_at desc;

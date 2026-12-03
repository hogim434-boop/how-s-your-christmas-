-- ============================================================================
-- 19. signup_log 뷰에 "만든마을" 칸 더하기 (12.2)
-- ============================================================================
--
-- 💡 왜 만들었나요?
--    "소속마을"에는 내가 만든 마을과 초대받아 들어간 마을이 섞여 보여서,
--    이 사람이 직접 만든 마을이 무엇인지 따로 알 수 없었습니다.
--    villages.created_by(마을을 만든 사람)를 보고, 직접 만든 마을 이름만 모아 보여 줍니다.
--
-- 💡 칸을 맨 뒤(소속마을 다음)에 붙이므로 create or replace로 충분합니다.
--    (뷰를 지우지 않으니 17번에서 막아 둔 브라우저 쪽 권한도 그대로 유지됩니다)

create or replace view private.signup_log as
select u.name as "이름",
  u.auth_provider as "가입방법",
  case u.signup_via when 'invite' then '초대링크' when 'direct' then '첫화면' end
    || case when u.signup_via_estimated then '(추정)' else '' end as "가입경로",
  iv.name as "초대받은마을",
  to_char(u.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "가입시각",
  to_char(a.last_sign_in_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "마지막로그인",
  (select count(*) from public.residents r where r.user_id = u.id) as "마을수",
  (select string_agg(v.name, ', ' order by r.joined_at)
     from public.residents r join public.villages v on v.id = r.village_id
    where r.user_id = u.id) as "소속마을",
  -- 새 칸: 이 사람이 직접 만든 마을 (만든 순서대로)
  (select string_agg(cv.name, ', ' order by cv.created_at)
     from public.villages cv
    where cv.created_by = u.id) as "만든마을"
from public.users u
join auth.users a on a.id = u.id
left join public.villages iv on iv.invite_code = u.signup_invite_code
order by u.created_at desc;

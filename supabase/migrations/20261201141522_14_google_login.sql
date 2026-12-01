-- ============================================================================
-- 14. 구글 로그인 추가 (12.1)
-- ============================================================================
--
-- 💡 users 표의 "가입 방법(auth_provider)" 칸은 정해진 값만 받도록 검사(check)가 걸려 있습니다.
--    지금까지는 'line', 'kakao'만 받았는데, 구글로 가입한 사람도 넣을 수 있게 'google'을 더합니다.
--    검사 규칙은 고칠 수 없어서, 옛 규칙을 지우고 새 규칙을 다시 만듭니다. (이미 있는 데이터는 그대로)

alter table public.users drop constraint if exists users_auth_provider_check;
alter table public.users
  add constraint users_auth_provider_check check (auth_provider in ('line', 'kakao', 'google'));

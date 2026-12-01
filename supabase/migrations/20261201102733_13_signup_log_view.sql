-- ============================================================================
-- 13. 가입·로그인 기록 보기 (12.1)
-- ============================================================================
--
-- 💡 왜 만들었나요?
--    Supabase 화면은 시각을 세계 표준시(UTC)로 보여 줘서, 누가 언제 가입·로그인했는지 보기 불편했습니다.
--    데이터베이스의 시간대 설정은 그대로 두고(UTC), 일본(=한국) 시간으로 바꿔 보여 주는 "뷰"를 하나 만듭니다.
--    뷰(view): 자주 쓰는 조회문을 표처럼 저장해 둔 것. 실제 데이터를 복사하지 않고, 열 때마다 새로 계산합니다.
--
-- 보는 법: 대시보드 Table Editor → 위쪽 schema를 private로 바꾸기 → signup_log
--
-- ⚠️ 회원 이름이 담기므로 private 스키마에 두고, 브라우저(anon·authenticated)에서는 읽을 수 없게 합니다.
-- ⚠️ 마지막로그인은 "가장 최근 한 번"만 나옵니다. 로그인할 때마다의 기록은 남지 않습니다.

create or replace view private.signup_log as
select
  u.name                                                        as 이름,
  u.auth_provider                                               as 가입방법,
  to_char(u.created_at      at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as 가입시각,
  to_char(a.last_sign_in_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as 마지막로그인
from public.users u
join auth.users a on a.id = u.id
order by u.created_at desc;

comment on view private.signup_log is '가입·로그인 기록 (일본·한국 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.signup_log from public, anon, authenticated;

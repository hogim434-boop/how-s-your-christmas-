-- ============================================================================
-- 15. 마을별 주민 보기 (12.1)
-- ============================================================================
--
-- 💡 왜 만들었나요?
--    "어느 마을에 누가 살고 있는지"를 보려면 villages·residents·users 세 표를 오가며 번호를 맞춰 봐야 했습니다.
--    세 표를 이어 붙여, 한 줄에 "마을 하나 + 주민 한 명"이 보이는 뷰를 만듭니다. (13번 signup_log와 같은 방식)
--    뷰(view): 자주 쓰는 조회문을 표처럼 저장해 둔 것. 실제 데이터를 복사하지 않고, 열 때마다 새로 계산합니다.
--
-- 보는 법: 대시보드 Table Editor → 위쪽 schema를 private로 바꾸기 → village_members
--
-- 💡 주민이 아직 없는 마을도 한 줄 나옵니다 (주민 칸은 비어 있음). left join: 짝이 없어도 왼쪽 표의 줄은 남기는 이어 붙이기
-- ⚠️ 회원 이름이 담기므로 private 스키마에 두고, 브라우저(anon·authenticated)에서는 읽을 수 없게 합니다.

create or replace view private.village_members as
select
  v.name                                                         as 마을이름,
  case v.kind when 'couple' then '커플' when 'friends' then '친구' else v.kind end as 종류,
  count(r.id) over (partition by v.id)                           as 주민수,
  v.capacity                                                     as 정원,
  u.name                                                         as 이름,
  r.nickname                                                     as 마을별명,
  u.auth_provider                                                as 가입방법,
  (r.user_id is not null and r.user_id = v.created_by)           as 만든사람,
  to_char(r.joined_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as 들어온시각,
  to_char(v.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as 마을생긴시각,
  v.invite_code                                                  as 초대코드
from public.villages v
left join public.residents r on r.village_id = v.id
left join public.users u on u.id = r.user_id
order by v.created_at desc, r.joined_at asc;

comment on view private.village_members is '마을별 주민 (일본·한국 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.village_members from public, anon, authenticated;

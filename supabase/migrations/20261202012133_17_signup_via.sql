-- ============================================================================
-- 17. 가입 경로 기록하기: 초대 링크로 왔나, 첫 화면(/)으로 왔나 (12.2)
-- ============================================================================
--
-- 💡 왜 만들었나요?
--    초대 링크(/?invite=코드)로 들어와 로그인하면, 서버는 로그인 동안 그 초대 코드를 들고 있지만
--    로그인이 끝나면 "어디로 보낼지" 정하는 데만 쓰고 버렸습니다. 그래서 누가 초대로 왔는지 알 수 없었습니다.
--    이제 "처음 가입할 때" 한 번만 그 경로를 users 표에 적어 둡니다. (다시 로그인해도 바뀌지 않음)
--
-- 새 칸
--   signup_via            'invite'(초대 링크) / 'direct'(그냥 첫 화면)
--   signup_invite_code    초대로 왔다면 그 초대 코드 (어느 마을 초대였는지 찾는 데 씀)
--   signup_via_estimated  true = 이 기능 전에 가입한 사람이라 "추측"으로 채운 값

alter table public.users
  add column signup_via text check (signup_via in ('invite', 'direct')),
  add column signup_invite_code text,
  add column signup_via_estimated boolean not null default false;

comment on column public.users.signup_via is '가입 경로: invite(초대 링크) / direct(첫 화면). 처음 가입할 때 한 번만 적습니다';
comment on column public.users.signup_invite_code is '초대 링크로 가입했을 때의 초대 코드';
comment on column public.users.signup_via_estimated is 'true = 12.2 이전 가입자라 마을 기록으로 추측한 값';

-- ── 이미 가입한 사람들은 추측으로 채웁니다 ─────────────────────────────
-- 규칙: 처음 들어간 마을이 "남이 만든 마을"이면 초대로 온 것 (남의 마을은 초대 코드 없이 못 들어가므로)
--       자기가 만든 마을이거나, 아직 마을이 없으면 첫 화면으로 온 것으로 봅니다
-- distinct on: 사람마다 "가장 먼저 들어간 마을" 한 줄만 고르는 방법
with first_res as (
  select distinct on (r.user_id) r.user_id, v.created_by, v.invite_code
  from public.residents r
  join public.villages v on v.id = r.village_id
  where r.user_id is not null
  order by r.user_id, r.joined_at
)
-- invited: 처음 마을이 있고, 그 마을을 만든 사람이 본인이 아니면 true
-- (is distinct from: 한쪽이 비어 있어도 "다르다"로 바르게 비교하는 방법. 마을 만든 사람이 탈퇴해 비어 있는 경우 대비)
, guess as (
  select u.id,
         (f.user_id is not null and f.created_by is distinct from u.id) as invited,
         f.invite_code
  from public.users u
  left join first_res f on f.user_id = u.id
)
update public.users u
set signup_via = case when g.invited then 'invite' else 'direct' end,
    signup_invite_code = case when g.invited then g.invite_code end,
    signup_via_estimated = true
from guess g
where g.id = u.id
  and u.signup_via is null;

-- ── signup_log 뷰에 가입경로·초대마을 칸 더하기 ─────────────────────────
-- 칸을 중간(가입방법 뒤)에 넣으려면 뷰를 지우고 다시 만들어야 합니다 (create or replace는 맨 뒤에만 붙일 수 있음)
-- 다시 만들면 권한도 처음 상태가 되므로, 아래에서 브라우저 쪽 권한을 다시 막습니다
drop view if exists private.signup_log;

create view private.signup_log as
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
    where r.user_id = u.id) as "소속마을"
from public.users u
join auth.users a on a.id = u.id
left join public.villages iv on iv.invite_code = u.signup_invite_code
order by u.created_at desc;

comment on view private.signup_log is '가입·로그인 기록 (일본·한국 시간). 대시보드 Table Editor에서 private 스키마를 골라 엽니다';
revoke all on private.signup_log from public, anon, authenticated;

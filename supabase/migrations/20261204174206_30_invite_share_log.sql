-- =============================================================================
-- 30. 초대 링크를 보냈는지 기록하고 sign up log에서 보기 (12.5)
-- =============================================================================
-- 마을 안 「초대」 창의 버튼(카카오톡·LINE·인스타 DM·링크 복사·다른 앱)을 누를 때마다 1줄씩 남기고,
-- 대시보드 private.signup_log 맨 오른쪽에 "몇 번 보냈는지 / 어떤 버튼으로" 칸을 더합니다.
--
-- ⚠️ "버튼을 눌렀다"까지만 알 수 있습니다. 메신저에서 실제로 전송했는지는 웹사이트가 알 수 없습니다.
--    (실제로 받은 사람이 들어왔는지는 「가입경로」·「초대받은마을」 칸으로 봅니다)

-- 1. 기록 표
create table public.invite_share_events (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  -- kakao = 카카오톡, line = LINE, instagram = 인스타 DM, copy = 링크 복사, more = 다른 앱(휴대폰 공유 창)
  kind text not null check (kind in ('kakao', 'line', 'instagram', 'copy', 'more')),
  created_at timestamptz not null default now()
);
create index invite_share_events_user_idx on public.invite_share_events (user_id);
create index invite_share_events_village_idx on public.invite_share_events (village_id);

-- 보안 규칙을 켜고 브라우저 쪽 역할에는 권한을 주지 않습니다 (쓰기는 아래 함수로만)
alter table public.invite_share_events enable row level security;
revoke all on public.invite_share_events from public, anon, authenticated;

-- 2. 기록 함수 (그 마을 주민만)
create function public.record_invite_share(p_village uuid, p_kind text)
returns void
language plpgsql security definer set search_path = ''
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
  if p_kind not in ('kakao', 'line', 'instagram', 'copy', 'more') then
    raise exception 'bad_kind';
  end if;
  insert into public.invite_share_events (village_id, user_id, kind) values (p_village, v_uid, p_kind);
end;
$$;

revoke execute on function public.record_invite_share(uuid, text) from public, anon, authenticated;
grant execute on function public.record_invite_share(uuid, text) to authenticated;

-- 3. sign up log에 칸 더하기 (기존 칸은 그대로, 맨 끝에 3칸)
--    초대보낸횟수: 초대 버튼을 누른 횟수 (모든 마을 합계)
--    초대보낸방법: 버튼별 횟수 (예: 카톡 3, 복사 1)
--    마지막초대:   마지막으로 누른 시각
create or replace view private.signup_log as
select u.name as "이름",
  u.auth_provider as "가입방법",
  case u.signup_via
    when 'invite' then '초대링크'
    when 'direct' then '첫화면'
    else null
  end || case when u.signup_via_estimated then '(추정)' else '' end as "가입경로",
  iv.name as "초대받은마을",
  to_char(u.created_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "가입시각",
  to_char(a.last_sign_in_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as "마지막로그인",
  (select count(*) from public.residents r where r.user_id = u.id) as "마을수",
  (select string_agg(v.name, ', ' order by r.joined_at)
     from public.residents r join public.villages v on v.id = r.village_id
    where r.user_id = u.id) as "소속마을",
  (select string_agg(cv.name, ', ' order by cv.created_at)
     from public.villages cv where cv.created_by = u.id) as "만든마을",
  (select count(*) from public.invite_share_events ie where ie.user_id = u.id) as "초대보낸횟수",
  (select string_agg(
            case k.kind
              when 'kakao' then '카톡'
              when 'line' then '라인'
              when 'instagram' then '인스타'
              when 'copy' then '복사'
              when 'more' then '다른앱'
            end || ' ' || k.n, ', ' order by k.n desc)
     from (select ie.kind, count(*) as n from public.invite_share_events ie
            where ie.user_id = u.id group by ie.kind) k) as "초대보낸방법",
  (select to_char(max(ie.created_at) at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI')
     from public.invite_share_events ie where ie.user_id = u.id) as "마지막초대"
from public.users u
join auth.users a on a.id = u.id
left join public.villages iv on iv.invite_code = u.signup_invite_code
order by u.created_at desc;

revoke all on private.signup_log from public, anon, authenticated;

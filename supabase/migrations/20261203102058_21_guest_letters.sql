-- ============================================================================
-- 21. 마을 밖 편지 → 내 집 업그레이드 (안 B "과자집으로 변해 가는 집") [확정 12.3]
-- ============================================================================
--
-- 💡 무엇을 하나요?
--   주민이 인스타 스토리에 "나에게 편지 쓰기" 링크(/to/<코드>)를 올리면,
--   마을 밖 사람이 로그인 없이 이름만 적고 그 주민에게 편지를 씁니다. (주민이 되지는 않습니다)
--   받은 편지가 1·3·5·7·10통이 될 때마다 받은 사람의 집이 한 단계씩 과자집으로 바뀝니다.
--
-- 💡 지키는 규칙
--   - 편지 링크 코드는 초대 코드와 완전히 다른 표(story_links)에 둡니다 → 눌러도 마을에 들어가지 않습니다
--   - 밖 편지 쓰기는 서버(비밀 키)만 합니다. 브라우저(anon·authenticated)는 표를 직접 읽거나 쓸 수 없습니다
--   - 편지 내용은 받은 사람만, 친구 편지처럼 잠금 시각(12.25) 뒤에 읽습니다
--   - 받은 개수는 본인만 압니다. 다른 주민에게는 "집 단계"만 알려 줍니다
--   - 마을 진행률·트리 장식(village_progress, decor_level)과는 상관없습니다
--   - 숨기기·신고 기능은 없습니다 (12.3 사용자 결정)
--
-- ⚠️ 화면 쪽 짝
--   - 단계 기준 1·3·5·7·10: lib/guest/levels.ts의 GUEST_LEVEL_THRESHOLDS
--   - 글자 수 500자: lib/letters/rules.ts의 LETTER_MAX_LENGTH / 편지지: lib/letters/papers.ts의 PAPER_KEYS
--   - 실시간 알림 이벤트 이름 'g'와 내용 {u, lv}: lib/village/liveProtocol.ts의 GUEST_LEVEL_EVENT
--   - 연속 작성 제한 숫자: lib/guest/send.ts 설명과 같게
--
-- 오류 코드: not_signed_in / not_resident / invalid_story_code(없는 링크·받는 사람이 마을을 떠남)
--           closed(잠금 시각부터 쓰기 마감) / too_many(연속 작성 제한) / invalid_input(이름·내용·편지지가 규칙 밖)

-- ---------------------------------------------------------------------------
-- 1. 표
-- ---------------------------------------------------------------------------

/** 주민마다 하나씩 있는 "나에게 편지 쓰기" 링크 코드 (마을마다 따로) */
create table public.story_links (
  code text primary key check (code ~ '^[a-z0-9]{12}$'),
  village_id uuid not null references public.villages (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (village_id, user_id)
);

comment on table public.story_links is '주민별 "나에게 편지 쓰기" 링크 코드. 초대 코드와 별개라 눌러도 주민이 되지 않습니다';

/** 마을 밖 사람이 보낸 편지 */
create table public.guest_letters (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages (id) on delete cascade,
  recipient_id uuid not null references public.users (id) on delete cascade,
  -- 보낸 사람이 적은 이름 1~20자
  sender_name text not null check (char_length(btrim(sender_name)) between 1 and 20),
  -- 내용 1~500자 (letters와 같은 규칙)
  content text not null check (char_length(btrim(content)) >= 1 and char_length(content) <= 500),
  paper text not null default 'plain' check (paper in ('plain', 'snow', 'tree', 'candy')),
  -- 연속 작성 제한용 값. 원래 IP가 아니라 서버가 만든 해시만 들어옵니다 (lib/guest/send.ts)
  client_hash text not null check (char_length(client_hash) between 16 and 128),
  created_at timestamptz not null default now()
);

comment on table public.guest_letters is '마을 밖 사람이 스토리 링크로 보낸 편지. 쓰기는 서버만, 읽기는 받은 사람만(잠금 뒤) 함수로';

create index guest_letters_recipient_idx on public.guest_letters (village_id, recipient_id);
create index guest_letters_client_idx on public.guest_letters (client_hash, created_at);

/** "스토리로 편지 받기" 공유 버튼을 누른 기록 (효과 확인용) */
create table public.story_share_events (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 세 표 모두 보안 규칙을 켜고, 브라우저 쪽 역할에는 아무 권한도 주지 않습니다.
-- (읽기·쓰기는 아래 함수로만. 함수는 security definer라 규칙을 지키며 대신 읽고 씁니다)
alter table public.story_links enable row level security;
alter table public.guest_letters enable row level security;
alter table public.story_share_events enable row level security;
revoke all on public.story_links, public.guest_letters, public.story_share_events from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. 단계 계산 (화면 쪽 짝: lib/guest/levels.ts)
-- ---------------------------------------------------------------------------

/** 받은 편지 수 → 집 단계 0~5 (1·3·5·7·10통) */
create function private.guest_level(p_count int)
returns int
language sql immutable set search_path = ''
as $$
  select case
    when p_count >= 10 then 5
    when p_count >= 7 then 4
    when p_count >= 5 then 3
    when p_count >= 3 then 2
    when p_count >= 1 then 1
    else 0
  end;
$$;

/** 한 마을에서 한 사람이 받은 밖 편지 수 */
create function private.guest_letter_count(p_village uuid, p_user uuid)
returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.guest_letters g
  where g.village_id = p_village and g.recipient_id = p_user;
$$;

-- ---------------------------------------------------------------------------
-- 3. 내 편지 링크 코드 (주민만). 없으면 만들어 돌려줍니다
-- ---------------------------------------------------------------------------
create function public.my_story_code(p_village uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;

  select s.code into v_code from public.story_links s where s.village_id = p_village and s.user_id = v_uid;
  if v_code is not null then
    return v_code;
  end if;

  -- 초대 코드와 같은 글자 규칙: 헷갈리는 글자(0·O·1·l·I)를 뺀 무작위 12자. 겹치면 다시 뽑습니다
  loop
    select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '')
      into v_code
      from generate_series(1, 12);
    exit when not exists (select 1 from public.story_links s where s.code = v_code);
  end loop;

  -- 두 화면에서 동시에 눌러도 한 줄만 생기게, 이미 있으면 그 코드를 씁니다
  insert into public.story_links (code, village_id, user_id) values (v_code, p_village, v_uid)
  on conflict (village_id, user_id) do nothing;
  select s.code into v_code from public.story_links s where s.village_id = p_village and s.user_id = v_uid;
  return v_code;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. 링크를 연 사람에게 보여 줄 정보 (로그인 전에도). 받는 사람 이름·마을 종류·지금 집 단계만
-- ---------------------------------------------------------------------------
create function public.story_target(p_code text)
returns table (recipient_name text, kind text, level int, closed boolean)
language sql stable security definer set search_path = ''
as $$
  select
    coalesce(r.nickname, u.name),
    v.kind,
    private.guest_level(private.guest_letter_count(s.village_id, s.user_id)),
    now() >= private.unlock_time()
  from public.story_links s
  join public.villages v on v.id = s.village_id
  -- 받는 사람이 아직 그 마을 주민일 때만 (마을을 떠났으면 빈 결과 → 사용할 수 없는 링크)
  join public.residents r on r.village_id = s.village_id and r.user_id = s.user_id
  join public.users u on u.id = s.user_id
  where s.code = p_code;
$$;

-- ---------------------------------------------------------------------------
-- 5. 밖 편지 보내기 — 서버(비밀 키, service_role)만 부릅니다 (lib/guest/send.ts)
-- ---------------------------------------------------------------------------
-- 연속 작성 제한: 같은 사람(client_hash)이 같은 링크에 10분 동안 3통, 모든 링크 합쳐 하루 20통까지.
-- 돌려주는 값: 보낸 뒤 받는 사람의 집 단계
create function public.send_guest_letter(p_code text, p_sender_name text, p_content text, p_paper text, p_client_hash text)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_village uuid;
  v_user uuid;
  v_recent int;
  v_today int;
begin
  -- for update: 같은 링크로 동시에 여러 통이 와도 한 통씩 차례로 세도록 링크 줄을 잠깐 잠급니다
  select s.village_id, s.user_id into v_village, v_user
    from public.story_links s
    where s.code = p_code
    for update;
  if v_village is null
     or not exists (select 1 from public.residents r where r.village_id = v_village and r.user_id = v_user) then
    raise exception 'invalid_story_code';
  end if;
  if now() >= private.unlock_time() then
    raise exception 'closed';
  end if;
  if p_sender_name is null or char_length(btrim(p_sender_name)) not between 1 and 20
     or p_content is null or char_length(btrim(p_content)) < 1 or char_length(p_content) > 500
     or p_paper is null or p_paper not in ('plain', 'snow', 'tree', 'candy') then
    raise exception 'invalid_input';
  end if;

  select count(*)::int into v_recent from public.guest_letters g
    where g.client_hash = p_client_hash and g.village_id = v_village and g.recipient_id = v_user
      and g.created_at > now() - interval '10 minutes';
  select count(*)::int into v_today from public.guest_letters g
    where g.client_hash = p_client_hash and g.created_at > now() - interval '1 day';
  if v_recent >= 3 or v_today >= 20 then
    raise exception 'too_many';
  end if;

  insert into public.guest_letters (village_id, recipient_id, sender_name, content, paper, client_hash)
  values (v_village, v_user, btrim(p_sender_name), p_content, p_paper, p_client_hash);

  return private.guest_level(private.guest_letter_count(v_village, v_user));
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 마을 주민별 집 단계 (주민만). 개수는 돌려주지 않습니다
-- ---------------------------------------------------------------------------
create function public.guest_house_levels(p_village uuid)
returns table (user_id uuid, level int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  return query
  select g.recipient_id, private.guest_level(count(*)::int)
  from public.guest_letters g
  join public.residents r on r.village_id = g.village_id and r.user_id = g.recipient_id
  where g.village_id = p_village
  group by g.recipient_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. 내가 받은 밖 편지 (본인만). 잠금 전에는 내용(content)을 비워서 돌려줍니다
-- ---------------------------------------------------------------------------
create function public.my_guest_letters(p_village uuid)
returns table (id uuid, sender_name text, paper text, content text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_open boolean := now() >= private.unlock_time();
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;
  if not private.is_resident(p_village) then
    raise exception 'not_resident';
  end if;
  return query
  select g.id, g.sender_name, g.paper, case when v_open then g.content end, g.created_at
  from public.guest_letters g
  where g.village_id = p_village and g.recipient_id = v_uid
  order by g.created_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. 공유 버튼 기록 (주민만)
-- ---------------------------------------------------------------------------
create function public.record_story_share(p_village uuid)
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
  insert into public.story_share_events (village_id, user_id) values (p_village, v_uid);
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. 실시간 알림: 밖 편지로 집 단계가 오르면 그 마을 채널에 알립니다 (함께 걷기와 같은 채널, 07 파일)
-- ---------------------------------------------------------------------------
-- 내용은 {u: 받은 사람 번호, lv: 새 단계}뿐입니다 (개수는 보내지 않음).
-- 알림이 실패해도 편지 저장은 그대로 되도록, 오류는 삼킵니다 (화면은 다시 연결될 때 단계를 다시 읽음)
create function private.guest_letters_after_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_count int := private.guest_letter_count(new.village_id, new.recipient_id);
  v_level int := private.guest_level(v_count);
begin
  if v_level > private.guest_level(v_count - 1) then
    begin
      perform realtime.send(
        jsonb_build_object('u', new.recipient_id, 'lv', v_level),
        'g',
        'village:' || new.village_id::text,
        true
      );
    exception when others then
      null;
    end;
  end if;
  return null;
end;
$$;

create trigger guest_letters_after_insert
  after insert on public.guest_letters
  for each row execute function private.guest_letters_after_insert();

-- ---------------------------------------------------------------------------
-- 10. 실행 권한
-- ---------------------------------------------------------------------------
revoke execute on function
  private.guest_level(int),
  private.guest_letter_count(uuid, uuid),
  private.guest_letters_after_insert(),
  public.my_story_code(uuid),
  public.story_target(text),
  public.send_guest_letter(text, text, text, text, text),
  public.guest_house_levels(uuid),
  public.my_guest_letters(uuid),
  public.record_story_share(uuid)
from public, anon, authenticated;

-- 링크 화면은 로그인 전에도 열리므로 story_target만 anon에게 엽니다
grant execute on function public.story_target(text) to anon, authenticated;
grant execute on function
  public.my_story_code(uuid),
  public.guest_house_levels(uuid),
  public.my_guest_letters(uuid),
  public.record_story_share(uuid)
to authenticated;
-- 보내기는 서버의 비밀 키(service_role)만
grant execute on function public.send_guest_letter(text, text, text, text, text) to service_role;

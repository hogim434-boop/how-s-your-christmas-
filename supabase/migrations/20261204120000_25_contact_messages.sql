-- ============================================================================
-- 25. 문의하기 (/contact 페이지) [12.4]
-- ============================================================================
--
-- 💡 무엇을 하나요?
--   앱 안의 문의 폼에서 보낸 내용을 이 표에 저장합니다. 운영자는 Supabase 화면(Table Editor)에서 읽습니다.
--   로그인하지 않은 사람도 보낼 수 있습니다 (로그인이 안 되는 문제도 문의할 수 있게).
--
-- 💡 지키는 규칙
--   - 저장은 서버(비밀 키, service_role)만 submit_contact_message 함수로 합니다.
--     브라우저(anon·authenticated)는 표를 읽지도 쓰지도 못합니다 (21번 guest_letters와 같은 방식)
--   - 같은 사람(IP+브라우저 해시)은 1시간 3건·하루 10건까지
--   - 개인정보는 최소로: 답장 메일은 적은 경우만, 원래 IP는 저장하지 않고 해시만
--   - 사용자가 탈퇴(삭제)하면 문의는 남기되 누구였는지(user_id)만 지웁니다 (on delete set null)
--
-- ⚠️ 화면 쪽 짝: lib/contact/rules.ts (종류 4가지, 내용 2000자, 메일 254자, 오류 이름)
-- 오류 코드: contact_invalid(입력이 규칙 밖) / contact_rate_limited(연속 제한)

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- 종류: bug(오류) / idea(제안) / account(계정·삭제 요청) / other(기타)
  category text not null check (category in ('bug', 'idea', 'account', 'other')),
  message text not null check (char_length(btrim(message)) >= 1 and char_length(message) <= 2000),
  -- 답장 받을 메일 (선택)
  reply_email text check (reply_email is null or (char_length(reply_email) <= 254 and reply_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  -- 로그인 중에 보냈으면 그 사람 (서버가 세션으로만 채움)
  user_id uuid references public.users (id) on delete set null,
  -- 보낼 때 화면 언어 (답장 언어 고르기용)
  locale text not null default 'ja' check (locale in ('ja', 'ko')),
  -- 연속 제한용 값. 원래 IP가 아니라 서버가 만든 해시만 (lib/guest/send.ts의 hashGuestClient)
  client_hash text not null check (char_length(client_hash) between 16 and 128)
);

comment on table public.contact_messages is '문의하기 폼으로 받은 문의. 쓰기는 서버만(submit_contact_message), 읽기는 운영자가 Supabase 화면에서';

create index contact_messages_created_idx on public.contact_messages (created_at desc);
create index contact_messages_client_idx on public.contact_messages (client_hash, created_at);
create index contact_messages_user_idx on public.contact_messages (user_id);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;

/** 문의 저장: 검사 + 연속 제한 후 한 줄 넣고 번호를 돌려줍니다 */
create function public.submit_contact_message(
  p_category text,
  p_message text,
  p_reply_email text,
  p_user_id uuid,
  p_locale text,
  p_client_hash text
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_message text := btrim(coalesce(p_message, ''));
  v_email text := nullif(btrim(coalesce(p_reply_email, '')), '');
  v_id uuid;
begin
  if p_category is null or p_category not in ('bug', 'idea', 'account', 'other')
    or char_length(v_message) < 1 or char_length(v_message) > 2000
    or (v_email is not null and (char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
    or p_locale is null or p_locale not in ('ja', 'ko')
    or p_client_hash is null or char_length(p_client_hash) not between 16 and 128 then
    raise exception 'contact_invalid';
  end if;

  -- 같은 사람이 짧은 시간에 너무 많이 보내지 못하게 (1시간 3건, 하루 10건)
  if (select count(*) from public.contact_messages c
      where c.client_hash = p_client_hash and c.created_at > now() - interval '1 hour') >= 3
    or (select count(*) from public.contact_messages c
      where c.client_hash = p_client_hash and c.created_at > now() - interval '1 day') >= 10 then
    raise exception 'contact_rate_limited';
  end if;

  insert into public.contact_messages (category, message, reply_email, user_id, locale, client_hash)
  values (p_category, v_message, v_email, p_user_id, p_locale, p_client_hash)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.submit_contact_message(text, text, text, uuid, text, text) from public, anon, authenticated;
-- 저장은 서버의 비밀 키(service_role)만
grant execute on function public.submit_contact_message(text, text, text, uuid, text, text) to service_role;

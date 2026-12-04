-- 26: 문의하기에 영어(en) 화면 언어 허용 (12.4)
--
-- 💡 왜 필요한가요?
--    12.4에 영어 화면과 영어 약관·문의하기를 붙였습니다. 영어 화면에서 문의를 보내면 locale = 'en'으로 오는데,
--    마이그레이션 25는 'ja'·'ko'만 받도록 막아 두어서 영어 문의가 "보내지 못했습니다"로 실패합니다.
--    표의 검사 규칙과 저장 함수의 검사, 두 곳에 'en'을 더합니다. (저장된 문의는 그대로입니다)

-- 1) 표의 검사 규칙: 이름이 자동으로 붙은 규칙(contact_messages_locale_check)을 지우고 다시 만듭니다
alter table public.contact_messages drop constraint if exists contact_messages_locale_check;
alter table public.contact_messages
  add constraint contact_messages_locale_check check (locale in ('ja', 'ko', 'en'));

-- 2) 저장 함수: 검사 줄의 언어 목록만 바뀌고 나머지는 마이그레이션 25와 같습니다
create or replace function public.submit_contact_message(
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
    or p_locale is null or p_locale not in ('ja', 'ko', 'en')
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

-- create or replace는 권한을 그대로 두지만, 혹시 모를 경우를 위해 25와 같은 권한을 다시 적습니다
revoke execute on function public.submit_contact_message(text, text, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.submit_contact_message(text, text, text, uuid, text, text) to service_role;

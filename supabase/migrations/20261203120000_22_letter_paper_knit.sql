-- 22. 편지지 "노르딕 니트(knit)" 추가 (12.3 편지지 디자인 교체: 시안 A·C·E·F·G)
--
-- 옛 편지지 이름 4개(plain·snow·tree·candy)는 그대로 두고 생김새만 바꿨습니다.
-- (이미 보낸 편지가 옛 이름으로 저장되어 있어서, 이름을 바꾸면 저장된 편지를 모두 고쳐 써야 합니다)
-- 새로 생긴 편지지 하나(knit)만 허용 목록에 더합니다. 기존 데이터는 바뀌지 않습니다.
-- ⚠️ 화면 쪽 목록: lib/letters/papers.ts의 PAPER_KEYS. 바꿀 때 함께 고칩니다

-- 1. 마을 안 편지(letters)와 마을 밖 편지(guest_letters)의 허용 목록
alter table public.letters drop constraint if exists letters_paper_check;
alter table public.letters
  add constraint letters_paper_check check (paper in ('plain', 'snow', 'tree', 'knit', 'candy'));

alter table public.guest_letters drop constraint if exists guest_letters_paper_check;
alter table public.guest_letters
  add constraint guest_letters_paper_check check (paper in ('plain', 'snow', 'tree', 'knit', 'candy'));

-- 2. 밖 편지 보내기 함수: 편지지 검사 목록에 knit 추가 (나머지는 21번과 같습니다)
--    create or replace는 기존 권한(서버만 부를 수 있음)을 그대로 유지합니다
create or replace function public.send_guest_letter(p_code text, p_sender_name text, p_content text, p_paper text, p_client_hash text)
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
     or p_paper is null or p_paper not in ('plain', 'snow', 'tree', 'knit', 'candy') then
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

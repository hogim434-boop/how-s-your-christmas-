-- =============================================================================
-- 42. 홍보 협업 쿠폰 코드 (12.11)
-- =============================================================================
-- 매거진·인플루언서가 홍보해 주는 대신, 팔로워가 전용 코드(예: FROMPROM)를 넣으면
-- 유료 편지지 20종(paper_pack)을 무료로 열어 줍니다.
--
-- 지키는 규칙
--  1) 코드가 맞으면 purchases(마이그레이션 40)에 0원짜리 한 줄을 적습니다
--     → 편지지 잠금(paper_locked)·"샀는지" 확인은 수정 없이 그대로 동작합니다
--     → 진짜 결제와는 결제 번호 자리(stripe_session_id)가 'promo:코드:사용자'인 것으로 구별합니다
--  2) 코드마다 기한(expires_at)과 선착순 인원(max_uses)이 있고, 넘으면 자동으로 마감됩니다
--  3) 여러 명이 동시에 넣어도 인원을 넘지 않도록, 코드 줄을 잠그고(for update) 한 명씩 처리합니다
--  4) 한 사람은 코드 하나만 한 번 쓸 수 있습니다 (이미 산 사람은 already_owned)
--  5) 코드 목록·사용 기록은 화면(브라우저)에서 읽거나 쓸 수 없습니다 (보안 규칙만 켜고 허용 규칙 없음)
--  💡 계정을 지우면 사용 기록도 같이 지워지지만, 쓴 인원(used_count)은 줄이지 않습니다 (선착순 자리는 돌려주지 않음)
--
-- 운영에서 자주 쓸 SQL (Supabase SQL 편집기에서 실행)
--   코드 추가:   insert into public.promo_codes (code, max_uses, expires_at, partner) values ('CODENAME', 100, '2026-12-25 23:59:59+09', '협업 계정 이름');
--   인원 바꾸기: update public.promo_codes set max_uses = 200 where code = 'FROMPROM';
--   기한 바꾸기: update public.promo_codes set expires_at = '2026-12-31 23:59:59+09' where code = 'FROMPROM';
--   남은 자리:   select code, used_count, max_uses, expires_at from public.promo_codes;
--   💡 코드는 반드시 대문자로 넣습니다 (사용자가 넣은 코드는 대문자로 바꿔서 찾습니다)

-- 1. 코드 목록
create table public.promo_codes (
  -- 코드 (대문자)
  code text primary key check (code = upper(code) and length(code) between 1 and 32),
  -- 무엇을 열어 주는지 (지금은 편지지 세트 하나뿐)
  product text not null default 'paper_pack' check (product in ('paper_pack')),
  -- 선착순 인원과 지금까지 쓴 인원
  max_uses integer not null check (max_uses >= 0),
  used_count integer not null default 0,
  -- 이 시각이 지나면 마감
  expires_at timestamptz not null,
  -- 어느 협업 계정의 코드인지 (메모용)
  partner text,
  created_at timestamptz not null default now()
);
alter table public.promo_codes enable row level security;

-- 2. 누가 어떤 코드를 썼는지
create table public.promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.promo_codes (code),
  -- 계정을 지우면 기록도 함께 지워집니다. 한 사람은 한 번만
  user_id uuid not null unique references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index promo_redemptions_code_idx on public.promo_redemptions (code);
alter table public.promo_redemptions enable row level security;

-- 3. 코드 쓰기 (화면에서 부르는 함수)
--    결과: ok / invalid(없는 코드) / expired(기한 지남) / sold_out(선착순 마감) / already_owned(이미 열림) / login_required
create function public.redeem_promo_code(p_code text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_row public.promo_codes%rowtype;
begin
  if v_uid is null then
    return 'login_required';
  end if;

  -- 코드 줄을 잠급니다 → 같은 코드를 동시에 넣은 사람은 앞사람이 끝날 때까지 기다립니다 (인원 초과 방지)
  select * into v_row from public.promo_codes where code = v_code for update;
  if not found then
    return 'invalid';
  end if;
  if now() > v_row.expires_at then
    return 'expired';
  end if;
  if private.has_paper_pack(v_uid) then
    return 'already_owned';
  end if;
  if v_row.used_count >= v_row.max_uses then
    return 'sold_out';
  end if;

  insert into public.purchases (user_id, product, stripe_session_id, amount, currency)
  values (v_uid, v_row.product, 'promo:' || v_code || ':' || v_uid::text, 0, null);
  insert into public.promo_redemptions (code, user_id) values (v_code, v_uid);
  update public.promo_codes set used_count = used_count + 1 where code = v_code;
  return 'ok';
end;
$$;

revoke execute on function public.redeem_promo_code(text) from public, anon, authenticated;
grant execute on function public.redeem_promo_code(text) to authenticated;

-- 4. 첫 코드: 프롬프롬 팔로워용 (선착순 100명, 12/25 23:59 일본 시간까지)
insert into public.promo_codes (code, max_uses, expires_at, partner)
values ('FROMPROM', 100, '2026-12-25 23:59:59+09', 'FROMPROM');

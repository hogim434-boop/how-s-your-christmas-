-- 40. 유료 편지지 세트 (12.9)
--
-- "한정 편지지 20종"을 150엔(한국은 1,500원)에 한 번 사면 이번 시즌 내내 마음껏 씁니다.
-- 결제는 Stripe가 맡고, 결제가 끝나면 서버(비밀 키)가 purchases에 한 줄을 적습니다.
--
-- 지키는 규칙
--  1) 구매 기록(purchases)은 본인 것만 읽을 수 있고, 화면(브라우저)에서는 쓸 수 없습니다 → 결제 없이 "샀다"고 적을 수 없음
--  2) 유료 편지지로 편지를 보내거나 고치려 하면, 데이터베이스가 구매 기록을 확인하고 없으면 거절합니다 (paper_locked)
--     → 화면을 조작해도 뚫리지 않습니다
--  3) 마을 밖 편지(guest_letters)는 로그인하지 않은 사람이 쓰므로 무료 편지지만 그대로 허용합니다
--
-- ⚠️ 화면 쪽 목록: lib/letters/papers.ts의 FREE_PAPER_KEYS·PREMIUM_PAPER_KEYS. 바꿀 때 함께 고칩니다

-- 1. 구매 기록
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  -- 산 사람. 계정을 지우면 기록도 함께 지워집니다
  user_id uuid not null references public.users (id) on delete cascade,
  -- 무엇을 샀는지 (지금은 편지지 세트 하나뿐)
  product text not null check (product in ('paper_pack')),
  -- Stripe 결제 번호. 같은 결제를 두 번 적지 않도록 하나만 허용합니다 (결제 완료 알림과 화면 확인이 겹쳐도 안전)
  stripe_session_id text not null unique,
  -- 실제로 낸 금액과 통화 (가장 작은 단위: 엔·원)
  amount integer,
  currency text,
  created_at timestamptz not null default now()
);
create index purchases_user_idx on public.purchases (user_id);

alter table public.purchases enable row level security;
grant select on public.purchases to authenticated;
create policy "본인 구매 기록만 읽기" on public.purchases
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 2. 편지지 세트를 샀는지 (security definer: 보안 규칙과 상관없이 확인)
create or replace function private.has_paper_pack(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.purchases p where p.user_id = p_user and p.product = 'paper_pack');
$$;

-- 3. 마을 안 편지의 허용 목록에 유료 편지지 20종을 더합니다 (무료 5종은 그대로)
alter table public.letters drop constraint if exists letters_paper_check;
alter table public.letters
  add constraint letters_paper_check check (paper in (
    'plain', 'snow', 'tree', 'knit', 'candy',
    'santa', 'musicbox', 'snowglobe', 'fireplace', 'wreath',
    'gingerbread', 'candycane', 'snowman', 'reindeer', 'presents',
    'auroraforest', 'ornaments', 'poinsettia', 'bells', 'cocoa',
    'polarbear', 'crystal', 'candles', 'penguin', 'lights'
  ));

-- 4. 유료 편지지는 산 사람만: 보내기·고치기 전에 확인합니다
create or replace function private.check_premium_paper()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.paper not in ('plain', 'snow', 'tree', 'knit', 'candy')
     and not private.has_paper_pack(new.sender_id) then
    raise exception 'paper_locked';
  end if;
  return new;
end;
$$;

create trigger letters_premium_paper
  before insert or update of paper on public.letters
  for each row execute function private.check_premium_paper();

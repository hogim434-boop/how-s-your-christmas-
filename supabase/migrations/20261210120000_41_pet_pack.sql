-- 41. 펫 세트 (12.10)
--
-- 펫 5종 중 강아지(dog)는 누구나 무료, 나머지 4종(고양이·토끼·펭귄·순록)은 "펫 세트"를 한 번 사면 씁니다.
-- 결제·기록 방식은 편지지 세트(40)와 같습니다: Stripe 결제가 끝나면 서버(비밀 키)가 purchases에 한 줄을 적습니다.
-- 산 기록은 계정에 붙으므로, 한 번 사면 내가 사는 모든 마을에서 씁니다.
--
-- 지키는 규칙
--  1) purchases에 'pet_pack'을 적을 수 있게 합니다 (화면에서 직접 쓰는 것은 40의 규칙대로 막혀 있음)
--  2) 주민 꾸미기 값(residents.character_parts)에 유료 펫이 들어오면, 산 기록이 없는 사람은 펫 칸만 지웁니다
--     💡 오류를 내지 않고 "펫만 빼는" 이유: 옷을 바꿔 저장할 때 펫 때문에 옷 저장까지 실패하지 않게
--
-- ⚠️ 화면 쪽 목록: lib/character/pets.ts의 FREE_PET_KEYS. 바꿀 때 함께 고칩니다

-- 1. 파는 물건에 펫 세트를 더합니다
alter table public.purchases drop constraint if exists purchases_product_check;
alter table public.purchases
  add constraint purchases_product_check check (product in ('paper_pack', 'pet_pack'));

-- 2. 펫 세트를 샀는지 (security definer: 보안 규칙과 상관없이 확인)
create or replace function private.has_pet_pack(p_user uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.purchases p where p.user_id = p_user and p.product = 'pet_pack');
$$;

-- 3. 유료 펫은 산 사람만: 꾸미기 값을 저장하기 전에 확인하고, 안 샀으면 펫 칸을 지웁니다
create or replace function private.check_pet()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if jsonb_typeof(new.character_parts) = 'object'
     and new.character_parts ? 'pet'
     and coalesce(new.character_parts ->> 'pet', '') not in ('dog')
     and not private.has_pet_pack(new.user_id) then
    new.character_parts := new.character_parts - 'pet';
  end if;
  return new;
end;
$$;

create trigger residents_pet_check
  before insert or update of character_parts on public.residents
  for each row execute function private.check_pet();

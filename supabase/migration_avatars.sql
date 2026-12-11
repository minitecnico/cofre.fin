-- ═════════════════════════════════════════════════════════════════════════
-- AVATARES
-- O avatar é desenhado no aparelho (DiceBear "Personas") a partir de uma
-- semente. Sem linha aqui, a semente é o próprio user_id — todo mundo já
-- nasce com um avatar fixo. "Sortear outro" em Ajustes grava uma semente nova.
--
-- A semente é um texto aleatório, não diz nada da pessoa: get_avatars() a
-- devolve pra quem estiver logado, para mostrar o avatar de quem viaja,
-- deposita na meta ou acompanha o empréstimo junto.
-- Idempotente.
-- ═════════════════════════════════════════════════════════════════════════

create table if not exists public.avatars (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  seed       text not null check (length(seed) between 1 and 64),
  updated_at timestamptz default now()
);

alter table public.avatars enable row level security;

drop policy if exists "avatars_dono" on public.avatars;
create policy "avatars_dono" on public.avatars
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.get_avatars(p_user_ids uuid[])
returns table (user_id uuid, seed text)
language sql security definer set search_path = public stable
as $$
  select a.user_id, a.seed from public.avatars a
  where a.user_id = any(p_user_ids)
  limit 200;
$$;
revoke execute on function public.get_avatars(uuid[]) from public, anon;
grant execute on function public.get_avatars(uuid[]) to authenticated;

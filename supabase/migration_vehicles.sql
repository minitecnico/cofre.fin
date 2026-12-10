-- ============================================================================
-- Migration: veículos (página Veículos, junto da Tabela FIPE)
-- ============================================================================
-- Ficha do veículo: placa, UF (pra calendário do IPVA), marca/modelo/ano, cor,
-- RENAVAM e o vínculo com a Tabela FIPE (códigos pra atualizar o preço depois).
--
-- `installment_group_id` liga o veículo ao empréstimo que o financiou (aba
-- Veículo no detalhe do empréstimo). Sem FK: o empréstimo é um grupo de
-- parcelas, não uma linha. Excluir o empréstimo só desfaz o vínculo
-- (loanService.remove) — o veículo continua.
--
-- `ipva_due`: vencimento informado à mão, pra UF cujo calendário o app ainda
-- não tem (o calendário por final de placa fica em constants/ipva.js).
-- Idempotente.
-- ============================================================================

create table if not exists public.vehicles (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  plate                text check (plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  uf                   char(2),
  brand                text check (length(brand) <= 100),
  model                text check (length(model) <= 200),
  model_year           int check (model_year between 1900 and 32000),
  fuel                 text check (length(fuel) <= 40),
  color                text check (length(color) <= 40),
  renavam              text check (renavam ~ '^[0-9]{9,11}$'),
  -- Tabela FIPE: códigos da API (pra reconsultar) + último preço visto
  fipe_type            text check (fipe_type in ('carros', 'motos', 'caminhoes')),
  fipe_brand           text,
  fipe_model           text,
  fipe_year            text,
  fipe_code            text,
  fipe_value           numeric(12, 2),
  fipe_reference       text,
  ipva_due             date,
  installment_group_id uuid,
  notes                text check (length(notes) <= 2000),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists idx_vehicles_user on public.vehicles(user_id, created_at);
-- Um veículo por empréstimo
create unique index if not exists uq_vehicles_loan on public.vehicles(installment_group_id)
  where installment_group_id is not null;

alter table public.vehicles enable row level security;

drop policy if exists vehicles_owner on public.vehicles;
create policy vehicles_owner on public.vehicles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

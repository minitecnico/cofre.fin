-- ============================================================================
-- Migration: despesas adicionais do empréstimo
-- ============================================================================
-- O que a compra financiada custa além das parcelas (ex.: carro → manutenção,
-- IPVA, seguro, combustível). Fica numa aba do detalhe do empréstimo.
--
-- Como gastos de viagem e parcelas de empréstimo, é um caderno à parte: NÃO
-- entra em `transactions`, no saldo nem nos gráficos — o propósito é saber
-- quanto o bem custou de verdade.
--
-- Anexo opcional (nota, orçamento, recibo) no bucket privado `loan-receipts`
-- (migration_loan_receipts.sql), em "{user_id}/{installment_group_id}/…" — as
-- policies do Storage de lá já cobrem. Só o dono vê.
-- Idempotente. Rodar depois de migration_loan_receipts.sql.
-- ============================================================================

create table if not exists public.loan_expenses (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  installment_group_id uuid not null,
  description          text not null check (length(description) between 1 and 200),
  amount               numeric(12, 2) not null check (amount >= 0),
  date                 date not null,
  category             text not null default 'outros'
                       check (category in ('manutencao', 'impostos', 'seguro', 'combustivel', 'outros')),
  notes                text check (length(notes) <= 2000),
  file_path            text,
  file_name            text,
  mime_type            text,
  created_at           timestamptz default now()
);
create index if not exists idx_loan_expenses_group on public.loan_expenses(installment_group_id, date desc);

alter table public.loan_expenses enable row level security;

drop policy if exists loan_expenses_owner on public.loan_expenses;
create policy loan_expenses_owner on public.loan_expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

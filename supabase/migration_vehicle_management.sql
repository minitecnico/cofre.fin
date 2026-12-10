-- ============================================================================
-- Migration: gestão do veículo (despesas, km, consumo e documentos)
-- ============================================================================
-- As despesas (`loan_expenses`) e os documentos (`loan_receipts`) passam a
-- pertencer a um VEÍCULO, a um EMPRÉSTIMO ou aos dois:
--   * vehicle_id           → lançado na gestão do veículo (/veiculos/:id)
--   * installment_group_id → lançado no detalhe do empréstimo
-- A tela mostra a união: no veículo financiado, o que foi lançado no
-- empréstimo aparece no veículo e vice-versa (sem copiar linha nenhuma).
-- Excluir o veículo ou o empréstimo apaga só o que é exclusivo dele; o que
-- é dos dois perde só o vínculo (services/index.js e services/vehicles.js).
--
-- Despesa ganha `odometer` (km no painel) e `liters` (abastecimento) → custo
-- por km e consumo médio. Categorias de carro ampliadas.
--
-- Rodar DEPOIS de migration_loan_receipts.sql, migration_loan_expenses.sql e
-- migration_vehicles.sql. Idempotente.
-- ============================================================================

-- Despesas
alter table public.loan_expenses add column if not exists vehicle_id uuid references public.vehicles(id) on delete set null;
alter table public.loan_expenses add column if not exists odometer int check (odometer >= 0);
alter table public.loan_expenses add column if not exists liters numeric(8, 2) check (liters > 0);
alter table public.loan_expenses alter column installment_group_id drop not null;
alter table public.loan_expenses drop constraint if exists loan_expenses_owner_check;
alter table public.loan_expenses add constraint loan_expenses_owner_check
  check (vehicle_id is not null or installment_group_id is not null);
alter table public.loan_expenses drop constraint if exists loan_expenses_category_check;
alter table public.loan_expenses add constraint loan_expenses_category_check
  check (category in ('manutencao', 'combustivel', 'impostos', 'seguro', 'multas', 'estacionamento', 'outros'));
create index if not exists idx_loan_expenses_vehicle on public.loan_expenses(vehicle_id, date desc);

-- Documentos
alter table public.loan_receipts add column if not exists vehicle_id uuid references public.vehicles(id) on delete set null;
alter table public.loan_receipts alter column installment_group_id drop not null;
alter table public.loan_receipts drop constraint if exists loan_receipts_owner_check;
alter table public.loan_receipts add constraint loan_receipts_owner_check
  check (vehicle_id is not null or installment_group_id is not null);
create index if not exists idx_loan_receipts_vehicle on public.loan_receipts(vehicle_id);

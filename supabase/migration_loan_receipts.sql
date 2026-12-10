-- ============================================================================
-- Migration: comprovantes nos empréstimos
-- ============================================================================
-- O dono anexa comprovantes ao empréstimo (pagamento de parcela, contrato,
-- quitação…) no detalhe do empréstimo.
--
-- 1. tabela `loan_receipts` → uma linha por arquivo, ligada ao empréstimo pelo
--    installment_group_id (sem FK: o empréstimo pode não ter linha em loan_meta).
-- 2. bucket PRIVADO `loan-receipts` → o arquivo, em
--    "{user_id}/{installment_group_id}/{uuid}.{ext}". O app abre via signed URL.
--
-- Só o dono: não aparecem no link público nem pra quem acompanha.
-- Excluir o empréstimo apaga os comprovantes (loanService.remove).
-- Idempotente.
-- ============================================================================

create table if not exists public.loan_receipts (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  installment_group_id uuid not null,
  file_path            text not null,
  file_name            text not null,
  mime_type            text not null,
  created_at           timestamptz default now()
);
create index if not exists idx_loan_receipts_group on public.loan_receipts(installment_group_id);

alter table public.loan_receipts enable row level security;

drop policy if exists loan_receipts_owner on public.loan_receipts;
create policy loan_receipts_owner on public.loan_receipts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Bucket privado: até 5 MB, só imagem ou PDF
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'loan-receipts', 'loan-receipts', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage: cada um só mexe na própria pasta.
drop policy if exists loan_receipts_select_own on storage.objects;
create policy loan_receipts_select_own on storage.objects
  for select using (bucket_id = 'loan-receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists loan_receipts_insert_own on storage.objects;
create policy loan_receipts_insert_own on storage.objects
  for insert with check (bucket_id = 'loan-receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists loan_receipts_delete_own on storage.objects;
create policy loan_receipts_delete_own on storage.objects
  for delete using (bucket_id = 'loan-receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- ═════════════════════════════════════════════════════════════════════════
-- CENTRAL DE PAGAMENTOS — pagamento avisado + aberturas por aparelho
-- Rode DEPOIS de migration_extrato_expiry.sql. Idempotente.
--
-- 1. resolve_debtor_statement passa a devolver `notified_at` em cada parcela
--    em aberto que está num aviso de pagamento PENDENTE: a central mostra
--    "aguardando confirmação" e não deixa pagar de novo (evita PIX em dobro).
--    Se o credor descartar o aviso, a parcela volta a ficar pagável.
--
-- 2. statement_views: cada vez que o devedor abre o link, grava o aparelho
--    (rótulo curto, ex. "iPhone · Safari" — sem IP, sem user-agent completo).
--    O credor vê em Cobranças › Central de pagamentos.
-- ═════════════════════════════════════════════════════════════════════════

-- ── 1. Extrato com parcelas já avisadas ─────────────────────────────────────
create or replace function public.resolve_debtor_statement(p_code text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select case
    -- Link vencido: não revela nada além do status.
    when d.share_expires_at is not null and d.share_expires_at < now()
      then jsonb_build_object('status', 'expired')
    -- Dívida quitada: só o nome, pra mensagem de "tudo pago". Se surgir
    -- cobrança nova, o mesmo link volta a mostrar o extrato.
    when not exists (
      select 1 from public.charges oc
       where oc.debtor_id = d.id and oc.user_id = d.user_id and not oc.paid
    )
      then jsonb_build_object('status', 'settled', 'debtor_name', d.name)
    else jsonb_build_object(
    'status', 'active',
    'expires_at', d.share_expires_at,
    'debtor_name', d.name,
    'owner_name', coalesce(
      k.name,
      u.raw_user_meta_data ->> 'full_name',
      u.raw_user_meta_data ->> 'name'
    ),
    'pix', case when k.key is null then null else jsonb_build_object(
      'key', k.key, 'key_type', k.key_type, 'name', k.name, 'city', k.city, 'label', k.label
    ) end,
    'charges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',                   c.id,
        'description',          c.description,
        'amount',               c.amount,
        'due_date',             c.due_date,
        'paid',                 c.paid,
        'paid_at',              c.paid_at,
        'installment_number',   c.installment_number,
        'installment_total',    c.installment_total,
        'installment_group_id', c.installment_group_id,
        'notified_at', case when c.paid then null else (
          select max(n.created_at) from public.payment_notices n
           where n.debtor_id = d.id and n.status = 'pending' and c.id = any(n.charge_ids)
        ) end
      ) order by c.due_date nulls last, c.created_at)
      from public.charges c
      where c.debtor_id = d.id and c.user_id = d.user_id
    ), '[]'::jsonb)
  ) end
  from public.debtors d
  left join auth.users u on u.id = d.user_id
  left join lateral (
    select pk.key, pk.key_type, pk.name, pk.city, pk.label
    from public.pix_keys pk
    where pk.user_id = d.user_id
    order by pk.is_default desc, pk.created_at asc
    limit 1
  ) k on true
  where d.share_code = p_code
    and length(p_code) >= 16
  limit 1;
$$;
grant execute on function public.resolve_debtor_statement(text) to anon, authenticated;

-- ── 2. Aberturas da central ─────────────────────────────────────────────────
create table if not exists public.statement_views (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade, -- credor
  debtor_id  uuid not null references public.debtors(id) on delete cascade,
  device     text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_statement_views_debtor on public.statement_views(debtor_id, created_at desc);

alter table public.statement_views enable row level security;

-- Credor lê e apaga as do próprio devedor; inserir só pela RPC abaixo.
drop policy if exists "statement_views_dono" on public.statement_views;
create policy "statement_views_dono" on public.statement_views
  for select using (auth.uid() = user_id);
drop policy if exists "statement_views_dono_delete" on public.statement_views;
create policy "statement_views_dono_delete" on public.statement_views
  for delete using (auth.uid() = user_id);

create or replace function public.log_statement_view(p_code text, p_device text)
returns void
language plpgsql
security definer
set search_path = public
volatile
as $$
declare
  v_debtor record;
  v_device text := left(coalesce(nullif(trim(p_device), ''), 'Aparelho desconhecido'), 60);
begin
  if p_code is null or length(p_code) < 16 then return; end if;

  select id, user_id into v_debtor from public.debtors where share_code = p_code;
  if not found then return; end if;

  -- O próprio credor testando o link não conta.
  if auth.uid() = v_debtor.user_id then return; end if;

  -- Recarregar a página não vira abertura nova (mesmo aparelho em 30 min).
  if exists (
    select 1 from public.statement_views v
     where v.debtor_id = v_debtor.id and v.device = v_device
       and v.created_at > now() - interval '30 minutes'
  ) then return; end if;

  -- Anti-spam: no máximo 50 aberturas por dia por devedor.
  if (select count(*) from public.statement_views v
       where v.debtor_id = v_debtor.id and v.created_at > now() - interval '1 day') >= 50 then
    return;
  end if;

  insert into public.statement_views (user_id, debtor_id, device)
  values (v_debtor.user_id, v_debtor.id, v_device);
end;
$$;
grant execute on function public.log_statement_view(text, text) to anon, authenticated;

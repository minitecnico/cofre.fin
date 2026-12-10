-- ============================================================================
-- Migration: documentos compartilhados no empréstimo (link e @nick)
-- ============================================================================
-- Com `loan_meta.share_docs` ligado (o dono liga na aba Documentos):
--   * quem abre o link /emprestimo/:code e quem acompanha pelo @nick VEEM os
--     documentos do empréstimo (inclusive os do veículo ligado a ele) e
--     ENVIAM documentos novos (ex.: comprovante de pagamento);
--   * o arquivo de quem não é o dono vai pra uma pasta própria no bucket
--     `loan-receipts`: "link/{share_code}/…" (anônimo) ou "member/{group}/…"
--     (quem acompanha) — as policies conferem o código/participação;
--   * a linha em loan_receipts é criada pela RPC loan_doc_add (security
--     definer): fica no nome do DONO (ele lista, abre e exclui como os dele),
--     com `sender_name` e `via` dizendo quem mandou.
-- Desligado (padrão): nada muda — o link continua só com o extrato.
-- Limite de 50 envios por empréstimo (link + quem acompanha), contra abuso.
--
-- Rodar DEPOIS de migration_loans_share.sql, migration_loan_receipts.sql e
-- migration_vehicle_management.sql. Idempotente.
-- ============================================================================

alter table public.loan_meta add column if not exists share_docs boolean not null default false;
alter table public.loan_receipts add column if not exists sender_name text check (length(sender_name) <= 80);
alter table public.loan_receipts add column if not exists via text check (via in ('link', 'member'));

-- Participante (convidado pelo @nick que aceitou)
create or replace function public.is_loan_member(p_group_id uuid)
returns boolean
language sql security definer set search_path = public stable
as $$
  select exists (
    select 1 from public.loan_members where installment_group_id = p_group_id and user_id = auth.uid()
  );
$$;
revoke execute on function public.is_loan_member(uuid) from public, anon;
grant execute on function public.is_loan_member(uuid) to authenticated;

/** Pode enviar pra esta pasta do bucket? ("link/{code}" ou "member/{group}") */
create or replace function public.loan_doc_upload_ok(p_kind text, p_key text)
returns boolean
language sql security definer set search_path = public stable
as $$
  select case p_kind
    when 'link' then exists (
      select 1 from public.loan_meta m where m.share_code = p_key and length(p_key) >= 16 and m.share_docs
    )
    when 'member' then exists (
      select 1 from public.loan_meta m
      where m.installment_group_id::text = p_key and m.share_docs
        and exists (select 1 from public.loan_members lm where lm.installment_group_id = m.installment_group_id and lm.user_id = auth.uid())
    )
    else false
  end;
$$;
revoke execute on function public.loan_doc_upload_ok(text, text) from public;
grant execute on function public.loan_doc_upload_ok(text, text) to anon, authenticated;

/**
 * Pode ler este arquivo? Dono da linha, ou documento de empréstimo com
 * share_docs ligado e (link ativo ou quem pergunta acompanha). O caminho só é
 * conhecido por quem tem o código/participação (vem no extrato).
 */
create or replace function public.loan_doc_visible(p_name text)
returns boolean
language sql security definer set search_path = public stable
as $$
  select exists (
    select 1
    from public.loan_receipts r
    left join public.loan_meta m on m.installment_group_id = r.installment_group_id
    where r.file_path = p_name
      and (
        r.user_id = auth.uid()
        or (m.share_docs and (m.share_code is not null
            or exists (select 1 from public.loan_members lm where lm.installment_group_id = m.installment_group_id and lm.user_id = auth.uid())))
      )
  );
$$;
revoke execute on function public.loan_doc_visible(text) from public;
grant execute on function public.loan_doc_visible(text) to anon, authenticated;

-- Storage: enviar nas pastas compartilhadas
drop policy if exists loan_docs_shared_insert on storage.objects;
create policy loan_docs_shared_insert on storage.objects
  for insert to anon, authenticated with check (
    bucket_id = 'loan-receipts'
    and (storage.foldername(name))[1] in ('link', 'member')
    and public.loan_doc_upload_ok((storage.foldername(name))[1], (storage.foldername(name))[2])
  );

-- Storage: ler (gera signed URL) o que é visível
drop policy if exists loan_docs_shared_select on storage.objects;
create policy loan_docs_shared_select on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'loan-receipts' and public.loan_doc_visible(name)
  );

-- Storage: o dono apaga o que recebeu (o arquivo está na pasta de quem enviou)
drop policy if exists loan_docs_owner_delete on storage.objects;
create policy loan_docs_owner_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'loan-receipts'
    and (storage.foldername(name))[1] in ('link', 'member')
    and exists (select 1 from public.loan_receipts r where r.file_path = objects.name and r.user_id = auth.uid())
  );

/**
 * Registra o documento enviado por quem tem o link (p_code) ou acompanha
 * (p_group). Confere permissão, pasta, arquivo no bucket, tipo e limite.
 */
create or replace function public.loan_doc_add(
  p_code text, p_group uuid, p_path text, p_name text, p_mime text, p_sender text default null
)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_meta public.loan_meta;
  v_via text;
begin
  if p_code is not null then
    select * into v_meta from public.loan_meta where share_code = p_code and length(p_code) >= 16 and share_docs;
    v_via := 'link';
    if v_meta is null or p_path not like 'link/' || p_code || '/%' then
      raise exception 'Envio de documentos desligado neste link.';
    end if;
  else
    select * into v_meta from public.loan_meta where installment_group_id = p_group and share_docs;
    v_via := 'member';
    if v_meta is null or not public.is_loan_member(p_group) or p_path not like 'member/' || p_group::text || '/%' then
      raise exception 'Envio de documentos desligado neste empréstimo.';
    end if;
  end if;

  if p_mime not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') then
    raise exception 'Envie uma imagem (JPG, PNG ou WEBP) ou um PDF.';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'loan-receipts' and name = p_path) then
    raise exception 'Arquivo não encontrado. Envie de novo.';
  end if;
  if (select count(*) from public.loan_receipts where installment_group_id = v_meta.installment_group_id and via is not null) >= 50 then
    raise exception 'Limite de documentos enviados por link atingido.';
  end if;

  insert into public.loan_receipts (user_id, installment_group_id, file_path, file_name, mime_type, sender_name, via)
  values (
    v_meta.user_id, v_meta.installment_group_id, p_path, left(coalesce(nullif(trim(p_name), ''), 'documento'), 200), p_mime,
    case when v_via = 'member' then public.user_display_name(auth.uid()) else nullif(left(trim(coalesce(p_sender, '')), 80), '') end,
    v_via
  );
end $$;
revoke execute on function public.loan_doc_add(text, uuid, text, text, text, text) from public;
grant execute on function public.loan_doc_add(text, uuid, text, text, text, text) to anon, authenticated;

/**
 * Extrato (mesmo de migration_loans_share.sql) + `share_docs` e, se ligado,
 * `documents` (caminho, nome, tipo, data, quem enviou).
 */
create or replace function public.loan_statement(p_group_id uuid)
returns jsonb
language sql security definer set search_path = public stable
as $$
  with m as (
    select * from public.loan_meta where installment_group_id = p_group_id
  ),
  p as (  -- parcelas nas despesas + fora delas
    select t.installment_number, t.installment_total, t.date, t.amount, t.paid, t.description, t.notes
    from public.transactions t join m on t.installment_group_id = m.installment_group_id and t.user_id = m.user_id
    union all
    select l.installment_number, l.installment_total, l.date, l.amount, l.paid, l.description, l.notes
    from public.loan_parcels l join m on l.installment_group_id = m.installment_group_id and l.user_id = m.user_id
  )
  select jsonb_build_object(
    'description', (
      select regexp_replace(p.description, '\s*\(\d+/\d+\)\s*$', '') from p order by p.installment_number limit 1
    ),
    'owner_name', public.user_display_name(m.user_id),
    'notes', m.notes,
    'monthly_rate', m.monthly_rate,
    'loan_info', (
      select substring(p.notes from '\[Financiamento\][^\n]*') from p
      where p.notes like '%[Financiamento]%' order by p.installment_number limit 1
    ),
    'parcels', coalesce((
      select jsonb_agg(jsonb_build_object(
        'number', p.installment_number,
        'total', p.installment_total,
        'date', p.date,
        'amount', p.amount,
        'paid', p.paid
      ) order by p.installment_number)
      from p
    ), '[]'::jsonb),
    'share_docs', m.share_docs,
    'documents', case when m.share_docs then coalesce((
      select jsonb_agg(jsonb_build_object(
        'path', r.file_path, 'name', r.file_name, 'mime', r.mime_type,
        'created_at', r.created_at, 'sender', r.sender_name
      ) order by r.created_at desc)
      from public.loan_receipts r
      where r.installment_group_id = m.installment_group_id and r.user_id = m.user_id
    ), '[]'::jsonb) else '[]'::jsonb end
  )
  from m;
$$;
revoke execute on function public.loan_statement(uuid) from public, anon, authenticated;

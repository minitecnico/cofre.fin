import { supabase } from './supabase';
import { randomLinkCode } from '../utils/randomCode';
import { PUBLIC_APP_URL, RECEIPT_EXT, RECEIPT_MAX_BYTES } from '../constants';

/**
 * TransactionService — wrapper sobre o cliente Supabase.
 * --------------------------------------------------------------
 * RLS garante que cada usuário só vê suas próprias transações,
 * então não precisamos passar user_id manualmente nos selects.
 *
 * No insert SIM precisamos: o supabase exige user_id pelo policy "with check".
 */

export async function currentUserId() {
  const { data } = await supabase.auth.getUser();
  return data.user?.id;
}

/**
 * Resolve um link de pagamento PIX (/pix/:code) — pra página pública.
 * Retorna { payload, amount, recipient_name, qr_url } ou null.
 */
export async function resolvePixLink(code) {
  const { data, error } = await supabase.rpc('resolve_pix_link', { p_code: code });
  if (error) throw error;
  return (data && data[0]) || null;
}

export const transactionService = {
  async list(filters = {}) {
    let query = supabase
      .from('transactions')
      .select(`
        *,
        category:categories ( id, name, color, icon, type ),
        credit_card:credit_cards ( id, name, color )
      `)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (filters.type) query = query.eq('type', filters.type);
    if (filters.categoryId) query = query.eq('category_id', filters.categoryId);
    if (filters.creditCardId) query = query.eq('credit_card_id', filters.creditCardId);
    if (filters.recurringId) query = query.eq('recurring_id', filters.recurringId);
    if (filters.installmentGroupId) query = query.eq('installment_group_id', filters.installmentGroupId);
    if (filters.startDate) query = query.gte('date', filters.startDate);
    if (filters.endDate) query = query.lte('date', filters.endDate);

    if (filters.limit) query = query.limit(filters.limit);

    const { data, error, count } = await query;
    if (error) throw error;
    return { transactions: data || [], total: count || data?.length || 0 };
  },

  async create(payload) {
    const userId = await currentUserId();
    const { data, error } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        type: payload.type,
        amount: payload.amount,
        description: payload.description,
        date: payload.date,
        category_id: payload.category_id,
        credit_card_id: payload.credit_card_id || null,
      })
      .select(`*, category:categories(*), credit_card:credit_cards(*)`)
      .single();
    if (error) throw error;
    return data;
  },

  /**
   * Cria várias transações de uma vez (lançamento em massa).
   * Mais eficiente que N chamadas separadas: 1 só request, transação atômica.
   *
   * Cada item do array deve ter: type, amount, description, date, category_id,
   * e opcionalmente credit_card_id.
   *
   * Retorna a quantidade criada.
   */
  async createBatch(items) {
    if (!items || items.length === 0) return { count: 0, transactions: [] };

    const userId = await currentUserId();
    const rows = items.map((item) => ({
      user_id: userId,
      type: item.type,
      amount: item.amount,
      description: item.description,
      date: item.date,
      category_id: item.category_id,
      credit_card_id: item.credit_card_id || null,
      paid: item.type === 'income', // receita já vem como recebida
    }));

    const { data, error } = await supabase
      .from('transactions')
      .insert(rows)
      .select(`*, category:categories(*), credit_card:credit_cards(*)`);
    if (error) throw error;
    return { count: data?.length || 0, transactions: data || [] };
  },

  async update(id, payload) {
    // Constrói o patch só com campos definidos no payload — permite atualizar
    // só `notes` (ex: anotar amortização) ou só `amount`, sem precisar
    // re-enviar tudo. Campos undefined ficam de fora.
    const patch = {};
    if (payload.type !== undefined) patch.type = payload.type;
    if (payload.amount !== undefined) patch.amount = payload.amount;
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.date !== undefined) patch.date = payload.date;
    if (payload.category_id !== undefined) patch.category_id = payload.category_id;
    if (payload.credit_card_id !== undefined) patch.credit_card_id = payload.credit_card_id || null;
    if (payload.notes !== undefined) patch.notes = payload.notes;
    if (payload.paid !== undefined) patch.paid = payload.paid;

    const { data, error } = await supabase
      .from('transactions')
      .update(patch)
      .eq('id', id)
      .select(`*, category:categories(*), credit_card:credit_cards(*)`)
      .single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (error) throw error;
  },

  /**
   * Remove TODAS as parcelas de uma compra (mesmo installment_group_id).
   */
  async removeGroup(groupId) {
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('installment_group_id', groupId);
    if (error) throw error;
  },

  /**
   * Cria uma compra parcelada — N transações com mesmo installment_group_id.
   * Cada parcela é independente (cai no mês correspondente, pode ser editada
   * separadamente). O groupId conecta todas para edição/exclusão em massa.
   *
   * @param {Object} payload - dados da compra (sem amount/date — calculados aqui)
   * @param {number} payload.totalAmount - valor TOTAL da compra
   * @param {number} payload.installmentCount - número de parcelas (>= 2)
   * @param {string} payload.startDate - data da primeira parcela (YYYY-MM-DD)
   * @param {string} payload.description - descrição (vai virar "X (1/N)", "X (2/N)"...)
   */
  async createInstallments(payload) {
    const { generateInstallmentDates, splitInstallmentAmount } = await import('../utils/format');
    const userId = await currentUserId();

    const { totalAmount, installmentCount, startDate, description, ...rest } = payload;

    if (installmentCount < 2) throw new Error('Use create() para 1 parcela');

    const dates = generateInstallmentDates(startDate, installmentCount);
    const amounts = splitInstallmentAmount(totalAmount, installmentCount);

    // Gera UUID no cliente — o Postgres aceita
    const groupId = crypto.randomUUID();

    const rows = dates.map((date, i) => ({
      user_id: userId,
      type: rest.type,
      amount: amounts[i],
      description: `${description} (${i + 1}/${installmentCount})`,
      date,
      category_id: rest.category_id,
      credit_card_id: rest.credit_card_id || null,
      installment_total: installmentCount,
      installment_number: i + 1,
      installment_group_id: groupId,
      paid: false,
    }));

    const { data, error } = await supabase.from('transactions').insert(rows).select();
    if (error) throw error;
    return { groupId, transactions: data };
  },

  /**
   * Alterna o status de pagamento de uma despesa.
   * Atualização otimista: o frontend já reflete a mudança antes da resposta.
   */
  async togglePaid(id, paid) {
    const { data, error } = await supabase
      .from('transactions')
      .update({ paid })
      .eq('id', id)
      .select(`*, category:categories(*), credit_card:credit_cards(*)`)
      .single();
    if (error) throw error;
    return data;
  },
};

export const categoryService = {
  async list(type) {
    let query = supabase.from('categories').select('*').order('name');
    if (type) query = query.eq('type', type);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async create(payload) {
    const userId = await currentUserId();
    const { data, error } = await supabase
      .from('categories')
      .insert({ user_id: userId, ...payload })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async update(id, payload) {
    const { data, error } = await supabase
      .from('categories')
      .update(payload)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw error;
  },
};

export const cardService = {
  /**
   * Lista enxuta dos cartões ativos (id, name, color) — sem o summary via RPC.
   * Pra selects/tarjas onde só interessa identificar o cartão (ex.: Cobranças).
   */
  async listSimple() {
    const { data, error } = await supabase
      .from('credit_cards')
      .select('id, name, color')
      .eq('active', true)
      .order('created_at');
    if (error) throw error;
    return data || [];
  },

  async list() {
    const { data, error } = await supabase
      .from('credit_cards')
      .select('*')
      .eq('active', true)
      .order('created_at');
    if (error) throw error;

    // Enriquecer com summary (fatura, disponível) via RPC para cada cartão
    const enriched = await Promise.all(
      (data || []).map(async (card) => {
        const { data: summary } = await supabase.rpc('get_card_summary', {
          p_card_id: card.id,
        });
        const s = summary?.[0] || {};
        return {
          card,
          // Limite total
          cardLimit: Number(s.card_limit || card.card_limit || 0),
          // Compras não pagas (ocupam limite) — agora considera TODAS as faturas não pagas
          openBill: Number(s.open_bill || 0),
          // Compras já pagas no ciclo (referência)
          paidInCycle: Number(s.paid_in_cycle || 0),
          // Compatibilidade com nomes antigos
          currentBill: Number(s.open_bill || 0),
          totalUsed: Number(s.total_used || 0),
          available: Number(s.available || card.card_limit || 0),
          purchaseCount: Number(s.purchase_count || 0),
          unpaidCount: Number(s.unpaid_count || 0),
          cycleStart: s.cycle_start,
          cycleEnd: s.cycle_end,
          utilizationPercent: Number(s.utilization_percent || 0),
          // Fatura "atual" (mais antiga não paga) — usado pelo botão "Pagar fatura"
          currentBillMonth: s.current_bill_month || null,
          currentBillAmount: Number(s.current_bill_amount || 0),
        };
      })
    );

    return enriched;
  },

  async create(payload) {
    const userId = await currentUserId();
    const { data, error } = await supabase
      .from('credit_cards')
      .insert({
        user_id: userId,
        name: payload.name,
        brand: payload.brand,
        last_digits: payload.lastDigits || null,
        card_limit: payload.limit,
        closing_day: payload.closingDay,
        due_day: payload.dueDay,
        color: payload.color,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async update(id, payload) {
    const { data, error } = await supabase
      .from('credit_cards')
      .update({
        name: payload.name,
        brand: payload.brand,
        last_digits: payload.lastDigits || null,
        card_limit: payload.limit,
        closing_day: payload.closingDay,
        due_day: payload.dueDay,
        color: payload.color,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async remove(id) {
    // Política de exclusão inteligente:
    //   - Cartão SEM nenhuma transação vinculada → apaga de verdade do banco
    //     (não acumula cartão morto / inativo sem serventia).
    //   - Cartão COM histórico → soft delete (active=false) pra não perder os
    //     lançamentos já feitos. Aí o "lixo" tem motivo de existir.
    // Retorna { hardDeleted } pra UI poder dar a mensagem certa.
    const [txRes, recRes] = await Promise.all([
      supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('credit_card_id', id),
      supabase.from('recurring_transactions').select('id', { count: 'exact', head: true }).eq('credit_card_id', id),
    ]);
    if (txRes.error) throw txRes.error;
    if (recRes.error) throw recRes.error;
    const refCount = (txRes.count ?? 0) + (recRes.count ?? 0);

    if (refCount === 0) {
      const { error } = await supabase.from('credit_cards').delete().eq('id', id);
      if (error) throw error;
      return { hardDeleted: true };
    }

    const { error } = await supabase
      .from('credit_cards')
      .update({ active: false })
      .eq('id', id);
    if (error) throw error;
    return { hardDeleted: false };
  },

  async history(cardId) {
    const { data, error } = await supabase
      .from('transactions')
      .select(`*, category:categories(*)`)
      .eq('credit_card_id', cardId)
      .order('date', { ascending: false })
      .limit(50);
    if (error) throw error;
    return data || [];
  },

  /**
   * Paga uma fatura específica do cartão (todas as compras não pagas daquela fatura).
   * @param {string} cardId - UUID do cartão
   * @param {string|null} billMonth - 'YYYY-MM-DD' (dia 1 do mês da fatura). Se null, paga a fatura mais antiga não paga.
   * @returns {Promise<number>} quantidade de compras marcadas como pagas.
   */
  async payBill(cardId, billMonth = null) {
    const { data, error } = await supabase.rpc('pay_card_bill', {
      p_card_id: cardId,
      p_bill_month: billMonth,
    });
    if (error) throw error;
    return data || 0;
  },

  /**
   * Lista todas as faturas do cartão (apenas meses que têm transações).
   * Retorna ordenado da mais antiga pra mais recente.
   */
  async bills(cardId) {
    const { data, error } = await supabase.rpc('get_card_bills', { p_card_id: cardId });
    if (error) throw error;
    return (data || []).map((b) => ({
      billMonth: b.bill_month,
      closesOn: b.closes_on,
      dueOn: b.due_on,
      totalAmount: Number(b.total_amount || 0),
      paidAmount: Number(b.paid_amount || 0),
      unpaidAmount: Number(b.unpaid_amount || 0),
      purchaseCount: Number(b.purchase_count || 0),
      isFullyPaid: !!b.is_fully_paid,
      isClosed: !!b.is_closed,
    }));
  },

  /**
   * Lista transações de UMA fatura específica.
   */
  async billTransactions(cardId, billMonth) {
    const { data, error } = await supabase.rpc('get_card_bill_transactions', {
      p_card_id: cardId,
      p_bill_month: billMonth,
    });
    if (error) throw error;
    return data || [];
  },
};

/**
 * RecurringService — gerencia transações recorrentes (modelos).
 * --------------------------------------------------------------
 * Modelos = "templates" que geram transações reais nos meses.
 * O frontend chama generateForMonth() ao abrir um mês — a função SQL
 * cria as transações que faltam (idempotente, não duplica).
 */
export const recurringService = {
  async list() {
    const { data, error } = await supabase
      .from('recurring_transactions')
      .select(`*, category:categories(*), credit_card:credit_cards(*)`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async create(payload) {
    const userId = await currentUserId();
    const { data, error } = await supabase
      .from('recurring_transactions')
      .insert({
        user_id: userId,
        type: payload.type,
        amount: payload.amount,
        description: payload.description,
        category_id: payload.category_id,
        credit_card_id: payload.credit_card_id || null,
        day_of_month: payload.day_of_month,
        start_month: payload.start_month, // YYYY-MM-DD (dia 1 do mês de início)
        end_month: payload.end_month ?? null, // YYYY-MM-01 do último mês a gerar; null = sem fim
        kind: payload.kind || 'recurring', // 'recurring' | 'subscription' (legado)
        active: true,
      })
      .select(`*, category:categories(*), credit_card:credit_cards(*)`)
      .single();
    if (error) throw error;
    return data;
  },

  async update(id, payload) {
    const { data, error } = await supabase
      .from('recurring_transactions')
      .update(payload)
      .eq('id', id)
      .select(`*, category:categories(*), credit_card:credit_cards(*)`)
      .single();
    if (error) throw error;
    return data;
  },

  async toggleActive(id, active) {
    const { error } = await supabase
      .from('recurring_transactions')
      .update({ active })
      .eq('id', id);
    if (error) throw error;
  },

  async remove(id) {
    // Exclui APENAS o modelo. As transações já geradas ficam (recurring_id vira
    // null pela FK on delete set null) — histórico preservado, para de gerar.
    const { error } = await supabase.from('recurring_transactions').delete().eq('id', id);
    if (error) throw error;
  },

  /**
   * Conta quantas transações este modelo já gerou (qualquer mês).
   * Usado pra UI mostrar "isto vai apagar N lançamentos".
   */
  async countGenerated(id) {
    const { count, error } = await supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('recurring_id', id);
    if (error) throw error;
    return count ?? 0;
  },

  /**
   * Exclusão TOTAL: apaga de verdade o modelo E todas as transações que ele
   * gerou (em qualquer mês). Sem deixar resíduo no banco.
   */
  async removeWithTransactions(id) {
    const { error: txErr } = await supabase
      .from('transactions')
      .delete()
      .eq('recurring_id', id);
    if (txErr) throw txErr;
    const { error } = await supabase
      .from('recurring_transactions')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },

  /**
   * Exclui vários modelos numa única request via `.in('id', ids)`.
   * Retorna a quantidade afetada (ou ids.length como fallback).
   */
  async removeMany(ids) {
    if (!ids || ids.length === 0) return 0;
    const { error, count } = await supabase
      .from('recurring_transactions')
      .delete({ count: 'exact' })
      .in('id', ids);
    if (error) throw error;
    return count ?? ids.length;
  },

  /**
   * Exclusão TOTAL em lote: apaga os modelos E todas as transações geradas
   * por eles. Retorna a quantidade de modelos excluídos.
   */
  async removeManyWithTransactions(ids) {
    if (!ids || ids.length === 0) return 0;
    const { error: txErr } = await supabase
      .from('transactions')
      .delete()
      .in('recurring_id', ids);
    if (txErr) throw txErr;
    const { error, count } = await supabase
      .from('recurring_transactions')
      .delete({ count: 'exact' })
      .in('id', ids);
    if (error) throw error;
    return count ?? ids.length;
  },

  /**
   * Atualiza o campo `active` de vários modelos em uma só chamada.
   */
  async setActiveMany(ids, active) {
    if (!ids || ids.length === 0) return 0;
    const { error, count } = await supabase
      .from('recurring_transactions')
      .update({ active }, { count: 'exact' })
      .in('id', ids);
    if (error) throw error;
    return count ?? ids.length;
  },

  /**
   * Gera as transações recorrentes do mês informado.
   * Idempotente: se já tiverem sido geradas, não duplica.
   * Retorna quantas foram criadas (0 = nada novo).
   */
  async generateForMonth(month) {
    const { data, error } = await supabase.rpc('generate_recurring_for_month', { p_month: month });
    if (error) throw error;
    return data || 0;
  },
};

/**
 * LoanService — empréstimos vigentes.
 * --------------------------------------------------------------
 * Empréstimo no Cofre = compra parcelada com `installment_total >= 36`
 * (≥ 3 anos). Não vive em `recurring_transactions` — são N parcelas em
 * `transactions` ligadas por `installment_group_id`. Esse service agrupa
 * essas parcelas pra mostrar o estado consolidado de cada empréstimo.
 */
/**
 * Totais derivados das parcelas de um empréstimo. Usado pelo list() e pela
 * atualização otimista ao marcar/desmarcar parcela paga (mesma conta nos dois).
 */
export function summarizeLoan(g) {
  let total = 0;
  let paid = 0;
  let paidCount = 0;
  for (const p of g.parcels) {
    const amount = Number(p.amount) || 0;
    total += amount;
    if (p.paid) { paid += amount; paidCount += 1; }
  }
  return {
    ...g,
    total,
    paid,
    unpaid: total - paid,
    paidCount,
    isActive: paidCount < g.parcels.length,
    inBudgetCount: g.parcels.filter((p) => p.inBudget).length,
    remainingCount: g.installmentTotal - paidCount,
    // valor médio da parcela
    installmentValue: total / g.installmentTotal,
    progressPercent: Math.round((paidCount / g.installmentTotal) * 100),
  };
}

const LOAN_RECEIPTS_BUCKET = 'loan-receipts';

/** Completa o escopo: empréstimo → veículo ligado a ele, e vice-versa. */
async function expandScope({ groupId = null, vehicleId = null }) {
  if (groupId && !vehicleId) {
    const { data, error } = await supabase.from('vehicles').select('id').eq('installment_group_id', groupId).maybeSingle();
    if (error) throw error;
    vehicleId = data?.id || null;
  } else if (vehicleId && !groupId) {
    const { data, error } = await supabase.from('vehicles').select('installment_group_id').eq('id', vehicleId).maybeSingle();
    if (error) throw error;
    groupId = data?.installment_group_id || null;
  }
  return { groupId, vehicleId };
}

const scopeFilter = ({ groupId, vehicleId }) =>
  [vehicleId && `vehicle_id.eq.${vehicleId}`, groupId && `installment_group_id.eq.${groupId}`].filter(Boolean).join(',');

const scopeColumns = ({ groupId, vehicleId }) => ({ installment_group_id: groupId, vehicle_id: vehicleId });

/** Acrescenta `url` assinada (1h) às linhas com arquivo. */
async function signRows(rows) {
  const paths = rows.filter((r) => r.file_path).map((r) => r.file_path);
  if (!paths.length) return rows;
  const { data, error } = await supabase.storage.from(LOAN_RECEIPTS_BUCKET).createSignedUrls(paths, 60 * 60);
  if (error) throw error;
  const urlByPath = Object.fromEntries(data.map((u) => [u.path, u.signedUrl]));
  return rows.map((r) => ({ ...r, url: r.file_path ? urlByPath[r.file_path] || null : null }));
}

/**
 * Ao excluir o empréstimo ou o veículo: despesa/documento só dele é apagado
 * (com o arquivo); o que também é do outro perde só este vínculo.
 * @param {'installment_group_id'|'vehicle_id'} column
 */
export async function detachOrDelete(column, id) {
  const other = column === 'vehicle_id' ? 'installment_group_id' : 'vehicle_id';
  for (const table of ['loan_expenses', 'loan_receipts']) {
    const { data, error } = await supabase.from(table).select(`id, file_path, ${other}`).eq(column, id);
    if (error) throw error;
    const shared = data.filter((r) => r[other]).map((r) => r.id);
    const own = data.filter((r) => !r[other]);
    if (shared.length) {
      const { error: e } = await supabase.from(table).update({ [column]: null }).in('id', shared);
      if (e) throw e;
    }
    const files = own.map((r) => r.file_path).filter(Boolean);
    if (files.length) {
      const { error: e } = await supabase.storage.from(LOAN_RECEIPTS_BUCKET).remove(files);
      if (e) throw e;
    }
    if (own.length) {
      const { error: e } = await supabase.from(table).delete().in('id', own.map((r) => r.id));
      if (e) throw e;
    }
  }
}

/**
 * Sobe um anexo (documento ou nota de despesa) no bucket privado, em
 * {user_id}/{veículo ou empréstimo}/… — a policy do Storage confere a 1ª pasta.
 */
async function uploadLoanFile(folder, file) {
  const ext = RECEIPT_EXT[file.type];
  if (!ext) throw new Error('Envie uma imagem (JPG, PNG ou WEBP) ou um PDF.');
  if (file.size > RECEIPT_MAX_BYTES) throw new Error('Arquivo muito grande — o limite é 5 MB.');

  const userId = await currentUserId();
  const path = `${userId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(LOAN_RECEIPTS_BUCKET)
    .upload(path, file, { contentType: file.type });
  if (error) throw error;
  return { userId, path };
}

export const loanService = {
  /**
   * Lista os empréstimos (vigentes e quitados — `isActive` diferencia).
   * Agrupa por installment_group_id e calcula totais.
   */
  async list() {
    // Threshold do que o Cofre considera "empréstimo" (vs parcelamento normal).
    // Abaixo dele, entra só o que foi marcado como empréstimo em loan_meta
    // (o LoanForm marca — ex.: um empréstimo de 24x).
    const LOAN_THRESHOLD = 36;

    // Observações / taxa / link de cada empréstimo (tabela à parte). Sem a
    // migration_loans_share.sql a lista segue funcionando, só sem esses dados.
    const { data: metas, error: metaError } = await supabase
      .from('loan_meta')
      .select('installment_group_id, notes, monthly_rate, share_code, share_docs');
    if (metaError) console.warn('loan_meta indisponível:', metaError.message);
    const metaByGroup = new Map((metas || []).map((m) => [m.installment_group_id, m]));
    const metaIds = [...metaByGroup.keys()];

    const { data, error } = await supabase
      .from('transactions')
      .select(`
        id, description, amount, date, paid, notes,
        installment_number, installment_total, installment_group_id,
        category:categories ( id, name, color ),
        credit_card:credit_cards ( id, name, color )
      `)
      .or(metaIds.length
        ? `installment_total.gte.${LOAN_THRESHOLD},installment_group_id.in.(${metaIds.join(',')})`
        : `installment_total.gte.${LOAN_THRESHOLD}`)
      .not('installment_group_id', 'is', null)
      .order('date', { ascending: true });

    if (error) throw error;

    // Parcelas fora das despesas (loan_parcels). Sem a migration, segue só com as de cima.
    const { data: hidden, error: hiddenError } = await supabase
      .from('loan_parcels')
      .select(`
        id, description, amount, date, paid, notes,
        installment_number, installment_total, installment_group_id,
        category:categories ( id, name, color ),
        credit_card:credit_cards ( id, name, color )
      `);
    if (hiddenError) console.warn('loan_parcels indisponível:', hiddenError.message);

    // inBudget: a parcela está em `transactions` (conta nas despesas/saldo) ou não
    const rows = [
      ...(data || []).map((tx) => ({ ...tx, inBudget: true })),
      ...(hidden || []).map((tx) => ({ ...tx, inBudget: false })),
    ].sort((a, b) => a.date.localeCompare(b.date));

    // Agrupa por installment_group_id
    const groups = new Map();
    for (const tx of rows) {
      const gid = tx.installment_group_id;
      if (!groups.has(gid)) {
        groups.set(gid, {
          groupId: gid,
          // pega descrição "limpa" tirando o " (X/N)" do final
          description: (tx.description || '').replace(/\s*\(\d+\/\d+\)\s*$/, ''),
          total: 0,
          paid: 0,
          unpaid: 0,
          parcels: [],
          firstDate: tx.date,
          installmentTotal: tx.installment_total,
          category: tx.category,
          creditCard: tx.credit_card,
          meta: metaByGroup.get(gid) || null,
        });
      }
      const g = groups.get(gid);
      const amount = Number(tx.amount) || 0;
      g.total += amount;
      if (tx.paid) g.paid += amount;
      else g.unpaid += amount;
      g.parcels.push(tx);
    }

    // Vigentes e quitados (isActive) — quitado continua acessível pra desmarcar parcela
    return Array.from(groups.values())
      .map((g) => {
        g.parcels.sort((a, b) => (a.installment_number || 0) - (b.installment_number || 0));
        return summarizeLoan(g);
      })
      .sort((a, b) => a.firstDate.localeCompare(b.firstDate));
  },

  /**
   * Cria um empréstimo com as parcelas FORA das despesas (loan_parcels): não
   * entram no saldo até serem incluídas no mês (includeParcels) ou de vez
   * (setInBudget). Divisão de centavos e datas iguais ao createInstallments.
   * @param {{totalAmount:number, installmentCount:number, startDate:string, description:string,
   *          category_id:string, credit_card_id?:string|null, firstNotes?:string}} payload
   */
  async create({ totalAmount, installmentCount, startDate, description, category_id, credit_card_id, firstNotes }) {
    const { generateInstallmentDates, splitInstallmentAmount } = await import('../utils/format');
    if (installmentCount < 2) throw new Error('Informe ao menos 2 parcelas');
    const dates = generateInstallmentDates(startDate, installmentCount);
    const amounts = splitInstallmentAmount(totalAmount, installmentCount);
    const groupId = crypto.randomUUID();

    const rows = dates.map((date, i) => ({
      installment_group_id: groupId,
      installment_number: i + 1,
      installment_total: installmentCount,
      description: `${description} (${i + 1}/${installmentCount})`,
      amount: amounts[i],
      date,
      category_id: category_id || null,
      credit_card_id: credit_card_id || null,
      notes: i === 0 ? firstNotes || null : null,
    }));
    const { error } = await supabase.from('loan_parcels').insert(rows);
    if (error) throw error;
    return { groupId };
  },

  /** Inclui parcelas nas despesas (passam a contar no saldo). */
  async includeParcels(ids) {
    const { error } = await supabase.rpc('loan_parcels_include', { p_ids: ids });
    if (error) throw error;
  },

  /** Tira parcelas das despesas (deixam de contar no saldo). */
  async excludeParcels(ids) {
    const { error } = await supabase.rpc('loan_parcels_exclude', { p_ids: ids });
    if (error) throw error;
  },

  /** Empréstimo inteiro nas despesas (true) ou fora delas (false). */
  async setInBudget(groupId, inBudget) {
    // Empréstimo antigo pode não ter loan_meta — cria vazio pra ele ser reconhecido como empréstimo.
    const { error: metaError } = await supabase.from('loan_meta')
      .upsert({ installment_group_id: groupId }, { onConflict: 'installment_group_id', ignoreDuplicates: true });
    if (metaError) throw metaError;
    const { error } = await supabase.rpc('loan_set_in_budget', { p_group_id: groupId, p_in: inBudget });
    if (error) throw error;
  },

  /** Marca uma parcela paga/não paga, na tabela onde ela estiver. */
  async setPaid(parcel, paid) {
    const table = parcel.inBudget ? 'transactions' : 'loan_parcels';
    const { error } = await supabase.from(table).update({ paid }).eq('id', parcel.id);
    if (error) throw error;
  },

  /** Exclui o empréstimo inteiro: parcelas (das duas tabelas), meta, convites, link, documentos e despesas adicionais (o veículo e o que é dele ficam, sem vínculo). */
  async remove(groupId) {
    await detachOrDelete('installment_group_id', groupId);
    // O veículo continua; só perde o vínculo com o empréstimo
    const { error: vErr } = await supabase.from('vehicles').update({ installment_group_id: null }).eq('installment_group_id', groupId);
    if (vErr) throw vErr;
    const results = await Promise.all([
      supabase.from('transactions').delete().eq('installment_group_id', groupId),
      supabase.from('loan_parcels').delete().eq('installment_group_id', groupId),
    ]);
    for (const r of results) if (r.error) throw r.error;
    const { error } = await supabase.from('loan_meta').delete().eq('installment_group_id', groupId);
    if (error) throw error;
  },

  /**
   * Parcelas de empréstimo de um mês, pro quadro em Despesas:
   * `hidden` = fora das despesas; `included` = já incluídas.
   * @param {string} startDate - 'YYYY-MM-01'
   * @param {string} endDate - último dia do mês
   */
  async monthParcels(startDate, endDate) {
    const [{ data: metas }, hidden] = await Promise.all([
      supabase.from('loan_meta').select('installment_group_id'),
      supabase.from('loan_parcels').select('id, description, amount, date, paid')
        .gte('date', startDate).lte('date', endDate).order('date'),
    ]);
    if (hidden.error) throw hidden.error;

    // "Já incluídas" = parcelas em transactions de grupos marcados como empréstimo
    const ids = (metas || []).map((m) => m.installment_group_id);
    let included = [];
    if (ids.length) {
      const { data, error } = await supabase.from('transactions').select('id, description, amount, date, paid')
        .in('installment_group_id', ids).gte('date', startDate).lte('date', endDate).order('date');
      if (error) throw error;
      included = data || [];
    }
    return { hidden: hidden.data || [], included };
  },

  /** Grava observações e/ou taxa (% a.m.) do empréstimo. */
  async saveMeta(groupId, { notes, monthly_rate }) {
    const { data, error } = await supabase
      .from('loan_meta')
      .upsert({ installment_group_id: groupId, notes, monthly_rate, updated_at: new Date().toISOString() },
        { onConflict: 'installment_group_id' })
      .select('installment_group_id, notes, monthly_rate, share_code, share_docs')
      .single();
    if (error) throw error;
    return data;
  },

  /**
   * Liga o link público <dominio>/emprestimo/<code> (o código é a credencial —
   * CSPRNG). Já existindo, reaproveita; `rotate: true` troca o código e o
   * anterior para de funcionar.
   * @returns {Promise<string>} código
   */
  async share(groupId, currentCode = null, { rotate = false } = {}) {
    if (currentCode && !rotate) return currentCode;
    const code = randomLinkCode();
    const { error } = await supabase
      .from('loan_meta')
      .upsert({ installment_group_id: groupId, share_code: code, updated_at: new Date().toISOString() },
        { onConflict: 'installment_group_id' });
    if (error) throw error;
    return code;
  },

  /** Liga/desliga: quem tem o link e quem acompanha veem e enviam documentos. */
  async setShareDocs(groupId, on) {
    const { error } = await supabase
      .from('loan_meta')
      .upsert({ installment_group_id: groupId, share_docs: on, updated_at: new Date().toISOString() },
        { onConflict: 'installment_group_id' });
    if (error) throw error;
  },

  /**
   * Documentos que vieram no extrato compartilhado (link ou @nick), com `url`
   * assinada (1h) — o Storage libera pela policy loan_doc_visible.
   */
  async sharedDocUrls(documents) {
    if (!documents?.length) return [];
    const { data, error } = await supabase.storage
      .from(LOAN_RECEIPTS_BUCKET)
      .createSignedUrls(documents.map((d) => d.path), 60 * 60);
    if (error) throw error;
    const urlByPath = Object.fromEntries(data.map((u) => [u.path, u.signedUrl]));
    return documents.map((d) => ({ ...d, url: urlByPath[d.path] || null }));
  },

  /**
   * Envio por quem não é o dono: `code` (link, sem login) ou `groupId` (quem
   * acompanha). Sobe na pasta compartilhada e registra pela RPC loan_doc_add.
   */
  async uploadSharedDoc({ code = null, groupId = null }, file, senderName = '') {
    const ext = RECEIPT_EXT[file.type];
    if (!ext) throw new Error('Envie uma imagem (JPG, PNG ou WEBP) ou um PDF.');
    if (file.size > RECEIPT_MAX_BYTES) throw new Error('Arquivo muito grande — o limite é 5 MB.');
    const path = code ? `link/${code}/${crypto.randomUUID()}.${ext}` : `member/${groupId}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from(LOAN_RECEIPTS_BUCKET)
      .upload(path, file, { contentType: file.type });
    if (upErr) throw new Error(/row-level security/i.test(upErr.message) ? 'O envio de documentos está desligado.' : upErr.message);
    const { error } = await supabase.rpc('loan_doc_add', {
      p_code: code, p_group: code ? null : groupId, p_path: path, p_name: file.name, p_mime: file.type, p_sender: senderName || null,
    });
    if (error) throw error;
  },

  async stopSharing(groupId) {
    const { error } = await supabase.from('loan_meta').update({ share_code: null }).eq('installment_group_id', groupId);
    if (error) throw error;
  },

  // ── Documentos e despesas adicionais — só o dono ───────────────────────
  // Pertencem ao empréstimo, ao veículo ou aos dois (migration_vehicle_management.sql).
  // `scope` = { groupId } e/ou { vehicleId }: a lista é a união dos dois.

  /** Documentos (mais recentes primeiro), com `url` assinada válida por 1h. */
  async listReceipts(scope) {
    const full = await expandScope(scope);
    const { data, error } = await supabase
      .from('loan_receipts')
      .select('*')
      .or(scopeFilter(full))
      .order('created_at', { ascending: false });
    if (error) throw error;
    return signRows(data);
  },

  /** Sobe o arquivo e registra. */
  async uploadReceipt(scope, file) {
    const full = await expandScope(scope);
    const { userId, path } = await uploadLoanFile(full.vehicleId || full.groupId, file);
    const { error } = await supabase.from('loan_receipts').insert({
      user_id: userId,
      ...scopeColumns(full),
      file_path: path,
      file_name: file.name,
      mime_type: file.type,
    });
    if (error) {
      // Sem a linha o arquivo fica inalcançável pelo app — não deixa lixo no bucket.
      await supabase.storage.from(LOAN_RECEIPTS_BUCKET).remove([path]);
      throw error;
    }
  },

  async removeReceipt(receipt) {
    const { error: rmErr } = await supabase.storage.from(LOAN_RECEIPTS_BUCKET).remove([receipt.file_path]);
    if (rmErr) throw rmErr;
    const { error } = await supabase.from('loan_receipts').delete().eq('id', receipt.id);
    if (error) throw error;
  },

  /**
   * Despesas adicionais (mais recentes primeiro); quem tem anexo vem com `url`
   * assinada (1h). Caderno à parte: não entram em transactions nem no saldo.
   */
  async listExpenses(scope) {
    const full = await expandScope(scope);
    const { data, error } = await supabase
      .from('loan_expenses')
      .select('*')
      .or(scopeFilter(full))
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return signRows(data);
  },

  /**
   * Cria (sem `expense`) ou edita uma despesa. `file` novo substitui o anexo;
   * `removeFile` tira o anexo atual.
   */
  async saveExpense(scope, expense, fields, { file = null, removeFile = false } = {}) {
    const full = await expandScope(scope);
    const row = { ...fields };
    let uploaded = null;
    if (file) {
      uploaded = await uploadLoanFile(full.vehicleId || full.groupId, file);
      Object.assign(row, { file_path: uploaded.path, file_name: file.name, mime_type: file.type });
    } else if (removeFile) {
      Object.assign(row, { file_path: null, file_name: null, mime_type: null });
    }

    const { error } = expense
      ? await supabase.from('loan_expenses').update(row).eq('id', expense.id)
      : await supabase.from('loan_expenses').insert({
        ...row, user_id: uploaded?.userId || await currentUserId(), ...scopeColumns(full),
      });
    if (error) {
      if (uploaded) await supabase.storage.from(LOAN_RECEIPTS_BUCKET).remove([uploaded.path]);
      throw error;
    }
    // Anexo antigo trocado ou retirado: limpa do bucket (falha aqui não desfaz o que já salvou)
    if (expense?.file_path && (file || removeFile)) {
      await supabase.storage.from(LOAN_RECEIPTS_BUCKET).remove([expense.file_path]);
    }
  },

  async removeExpense(expense) {
    if (expense.file_path) {
      const { error: rmErr } = await supabase.storage.from(LOAN_RECEIPTS_BUCKET).remove([expense.file_path]);
      if (rmErr) throw rmErr;
    }
    const { error } = await supabase.from('loan_expenses').delete().eq('id', expense.id);
    if (error) throw error;
  },

  // ── Convite pelo @nick (acompanhar só leitura) ──────────────────────────

  /** Quem acompanha e quem foi convidado (visão do dono). */
  async people(groupId) {
    const [members, invites] = await Promise.all([
      supabase.from('loan_members').select('user_id, display_name').eq('installment_group_id', groupId).order('joined_at'),
      supabase.from('loan_invites').select('id, invitee_nick').eq('installment_group_id', groupId).eq('status', 'pending').order('created_at'),
    ]);
    for (const r of [members, invites]) if (r.error) throw r.error;
    return { members: members.data || [], invites: invites.data || [] };
  },

  async invite(groupId, nick) {
    const { error } = await supabase.rpc('invite_to_loan', { p_group_id: groupId, p_nick: nick });
    if (error) throw error;
  },

  async cancelInvite(inviteId) {
    const { error } = await supabase.from('loan_invites').delete().eq('id', inviteId);
    if (error) throw error;
  },

  /** Dono remove alguém, ou a própria pessoa deixa de acompanhar. */
  async removeMember(groupId, userId) {
    const { error } = await supabase.from('loan_members').delete().eq('installment_group_id', groupId).eq('user_id', userId);
    if (error) throw error;
  },

  /** Convites pendentes que eu recebi. */
  async myInvites() {
    const { data, error } = await supabase.rpc('list_my_loan_invites');
    if (error) throw error;
    return data || [];
  },

  async respondInvite(inviteId, accept) {
    const { error } = await supabase.rpc('respond_loan_invite', { p_invite_id: inviteId, p_accept: accept });
    if (error) throw error;
  },

  /** Empréstimos de outras pessoas que eu acompanho: [{ installment_group_id, statement }]. */
  async sharedWithMe() {
    const { data, error } = await supabase.rpc('list_loans_shared_with_me');
    if (error) throw error;
    return (data || []).filter((r) => r.statement?.parcels?.length);
  },

  /** Página pública: empréstimo pelo código do link, ou null. */
  async resolveShare(code) {
    const { data, error } = await supabase.rpc('resolve_loan_share', { p_code: code });
    if (error) throw error;
    return data || null;
  },
};

export const loanShareUrl = (code) => `${PUBLIC_APP_URL}/emprestimo/${code}`;

/**
 * DashboardService — usa as RPC functions criadas no schema.sql
 * Aceita mês de referência ('YYYY-MM') para todas as agregações.
 */
export const dashboardService = {
  async summary(period = 'month', referenceMonth = null) {
    // Calcula mês anterior pra comparação
    const previousMonth = (() => {
      if (!referenceMonth) {
        // Se não passou mês de referência, usa o atual
        const now = new Date();
        const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
      }
      const [y, m] = referenceMonth.split('-').map(Number);
      const prev = new Date(y, m - 2, 1); // m-2: getMonth é 0-indexed e queremos -1 mês
      return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    })();

    const [balance, periodSummary, byCategory, previousBalance] = await Promise.all([
      supabase.rpc('get_balance', { p_month: referenceMonth }).then((r) => r.data?.[0] || { balance: 0, total_income: 0, total_expense: 0 }),
      supabase.rpc('get_period_summary', { p_period: period, p_reference: referenceMonth }).then((r) => r.data?.[0] || { income: 0, expense: 0, balance: 0, tx_count: 0 }),
      supabase.rpc('get_expenses_by_category', { p_month: referenceMonth }).then((r) => r.data || []),
      supabase.rpc('get_balance', { p_month: previousMonth }).then((r) => r.data?.[0] || { balance: 0, total_income: 0, total_expense: 0 }),
    ]);
    // Normaliza pra estrutura que o frontend já consome
    const balanceObj = { balance: Number(balance.balance) || 0 };
    const periodObj = {
      income: Number(periodSummary.income) || 0,
      expense: Number(periodSummary.expense) || 0,
    };

    // Comparação com mês anterior — calcula variações em %
    const prevIncome = Number(previousBalance.total_income) || 0;
    const prevExpense = Number(previousBalance.total_expense) || 0;
    const prevBalanceVal = Number(previousBalance.balance) || 0;

    function pctChange(current, previous) {
      // Base praticamente zero (< 1 centavo) não dá comparação útil — geraria
      // porcentagens absurdas tipo "+20000000%". Trata como "sem base".
      if (Math.abs(previous) < 0.005) return null;
      return ((current - previous) / Math.abs(previous)) * 100;
    }

    const comparison = {
      incomeChange: pctChange(periodObj.income, prevIncome),
      expenseChange: pctChange(periodObj.expense, prevExpense),
      balanceChange: pctChange(balanceObj.balance, prevBalanceVal),
    };

    return {
      balance: balanceObj,
      periodSummary: periodObj,
      comparison,
      byCategory: byCategory.map((c) => ({
        categoryId: c.category_id,
        name: c.name,
        color: c.color,
        total: Number(c.total) || 0,
      })),
    };
  },

  /** Receita, despesa e saldo de cada mês, os últimos `months` até `endMonth` ('YYYY-MM'). */
  async monthly(endMonth, months) {
    const { data, error } = await supabase.rpc('get_monthly_summary', { p_end_month: endMonth, p_months: months });
    if (error) throw error;
    return (data || []).map((m) => ({
      month: m.month,
      income: Number(m.income) || 0,
      expense: Number(m.expense) || 0,
      balance: Number(m.balance) || 0,
    }));
  },
};

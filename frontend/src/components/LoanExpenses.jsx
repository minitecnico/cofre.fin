import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Paperclip, Loader2, X, Trash2, FileText } from 'lucide-react';
import { loanService } from '../services';
import { LOAN_EXPENSE_CATEGORIES, loanExpenseCategory, RECEIPT_ACCEPT } from '../constants';
import { formatCurrency, formatDate, parseAmount, todayISO, toAmountInput } from '../utils/format';

const EMPTY = { description: '', amount: '', date: '', category: 'manutencao', notes: '', odometer: '', liters: '' };

/**
 * Despesas do veículo / do bem financiado (manutenção, combustível, IPVA,
 * seguro…), com km, litros e anexo opcionais. Caderno à parte: não entra nas
 * despesas do mês nem no saldo — serve pra saber quanto o bem custa de verdade.
 *
 * @param {{ groupId?: string, vehicleId?: string }} scope - empréstimo e/ou veículo (a lista é a união)
 * @param {number|null} paidParcels - no empréstimo: soma das parcelas pagas (card "Custo até agora")
 * @param {Function} [onChange] - avisa a página quando a lista muda (gráficos do veículo)
 * @param {boolean} [compact] - dentro de modal estreito: formulário em 2 colunas (o breakpoint é da tela, não do modal)
 */
export default function LoanExpenses({ scope, paidParcels = null, onChange, compact = false }) {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // null = lista; 'new' = criando; objeto = editando
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    try {
      const list = await loanService.listExpenses(scope);
      setExpenses(list);
      onChange?.(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [scope.groupId, scope.vehicleId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const total = expenses.reduce((a, e) => a + Number(e.amount), 0);
  const byCategory = useMemo(() => {
    const sums = {};
    for (const e of expenses) sums[e.category] = (sums[e.category] || 0) + Number(e.amount);
    return LOAN_EXPENSE_CATEGORIES.filter((c) => sums[c.value]).map((c) => ({ ...c, total: sums[c.value] }));
  }, [expenses]);

  if (editing) {
    return (
      <ExpenseForm
        scope={scope}
        compact={compact}
        expense={editing === 'new' ? null : editing}
        onDone={async () => { setEditing(null); await load(); }}
        onCancel={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className={`grid gap-3 ${paidParcels != null ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <div className="rounded-2xl border border-hairline-light bg-white p-4 min-w-0">
          <p className="text-[10px] uppercase tracking-widest font-bold text-ink-500">{paidParcels != null ? 'Despesas adicionais' : 'Total de despesas'}</p>
          <p className="font-display text-lg font-bold tabular-nums mt-1 break-words">{formatCurrency(total)}</p>
          <p className="text-[11px] text-ink-500 mt-0.5">{expenses.length} {expenses.length === 1 ? 'lançamento' : 'lançamentos'}</p>
        </div>
        {paidParcels != null && (
          <div className="rounded-2xl border border-hairline-light bg-white p-4 min-w-0">
            <p className="text-[10px] uppercase tracking-widest font-bold text-ink-500">Custo até agora</p>
            <p className="font-display text-lg font-bold tabular-nums mt-1 break-words">{formatCurrency(paidParcels + total)}</p>
            <p className="text-[11px] text-ink-500 mt-0.5">Parcelas pagas + despesas</p>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="flex flex-wrap gap-2 flex-1 min-w-0">
          {byCategory.map((c) => (
            <span key={c.value} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-soft text-xs font-semibold text-ink-700">
              <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
              {c.label} · <span className="tabular-nums">{formatCurrency(c.total)}</span>
            </span>
          ))}
        </div>
        <button type="button" onClick={() => setEditing('new')} className="btn-accent w-full sm:w-auto min-h-[44px] flex-shrink-0">
          <Plus className="w-4 h-4" strokeWidth={2.5} /> Adicionar despesa
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 bg-red-50 border border-negative text-negative text-sm rounded-xl">{error}</div>
      )}

      {loading ? (
        <div className="h-16 bg-ink-100 animate-pulse rounded-xl" />
      ) : expenses.length === 0 ? (
        <p className="text-sm text-ink-500 text-center py-4">
          Anote aqui os gastos: manutenção, combustível, IPVA, seguro, multas…
          Com o km do painel, o Cofre calcula custo por km e consumo. Não entra nas despesas do mês nem no saldo.
        </p>
      ) : (
        <ul className="rounded-2xl border border-hairline-light bg-white divide-y divide-hairline-light overflow-hidden">
          {expenses.map((e) => {
            const cat = loanExpenseCategory(e.category);
            return (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                <button type="button" onClick={() => setEditing(e)} className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px]">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink-900 truncate">{e.description}</span>
                    <span className="block text-xs text-ink-500 truncate">
                      {[formatDate(e.date, 'numeric'), cat.label,
                        e.odometer != null && `${Number(e.odometer).toLocaleString('pt-BR')} km`,
                        e.liters != null && `${String(e.liters).replace('.', ',')} L`, e.notes].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="font-display font-bold tabular-nums text-ink-900 flex-shrink-0">{formatCurrency(e.amount)}</span>
                </button>
                {e.url && (
                  <a href={e.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir anexo ${e.file_name}`} title={e.file_name}
                    className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center flex-shrink-0 text-ink-500 hover:bg-ink-100">
                    <Paperclip className="w-4 h-4" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Criar/editar uma despesa adicional (excluir fica aqui dentro, com confirmação). */
export function ExpenseForm({ scope, expense, onDone, onCancel, title = null, compact = false }) {
  const [form, setForm] = useState(() => (expense
    ? {
      description: expense.description, amount: toAmountInput(expense.amount), date: expense.date, category: expense.category,
      notes: expense.notes || '', odometer: expense.odometer != null ? String(expense.odometer) : '',
      liters: expense.liters != null ? toAmountInput(expense.liters) : '',
    }
    : { ...EMPTY, date: todayISO() }));
  const [file, setFile] = useState(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const currentFile = file ? file.name : !removeFile && expense?.file_name;

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onDone();
    } catch (err) {
      setError(err.message || 'Não foi possível salvar. Tente de novo.');
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const amount = parseAmount(form.amount);
    if (!form.description.trim()) return setError('Informe a descrição.');
    if (!(amount > 0)) return setError('Informe um valor maior que zero.');
    if (!form.date) return setError('Informe a data.');
    const odometer = form.odometer.trim() === '' ? null : Number(form.odometer.replace(/\D/g, ''));
    const liters = form.category !== 'combustivel' || form.liters.trim() === '' ? null : parseAmount(form.liters);
    if (liters != null && !(liters > 0)) return setError('Litros inválidos.');
    run(() => loanService.saveExpense(scope, expense, {
      description: form.description.trim(),
      amount,
      date: form.date,
      category: form.category,
      notes: form.notes.trim() || null,
      odometer,
      liters,
    }, { file, removeFile }));
  }

  function pickFile(e) {
    const f = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (f) { setFile(f); setRemoveFile(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4 animate-fade-in">
      <p className="font-display font-bold">{title || (expense ? 'Editar despesa' : 'Nova despesa')}</p>

      <div>
        <label className="label">Descrição</label>
        <input className="input-field" value={form.description} onChange={set('description')} maxLength={200}
          placeholder="Ex.: troca de óleo, IPVA 2027, abastecimento" required />
      </div>

      <div>
        <label className="label">Categoria</label>
        <div className="flex flex-wrap gap-2">
          {LOAN_EXPENSE_CATEGORIES.map((c) => {
            const active = form.category === c.value;
            return (
              <button key={c.value} type="button" aria-pressed={active}
                onClick={() => setForm((f) => ({ ...f, category: c.value }))}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-full border text-xs font-semibold transition-colors ${
                  active ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-white text-ink-700 hover:border-ink-400'
                }`}>
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: c.color }} />
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-3 ${compact ? '' : form.category === 'combustivel' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <div className="min-w-0">
          <label className="label">Valor</label>
          <input className="input-field font-mono text-right" type="text" inputMode="decimal" value={form.amount}
            onChange={set('amount')} placeholder="0,00" required />
        </div>
        <div className="min-w-0">
          <label className="label">Data</label>
          <input className="input-field min-w-0" type="date" value={form.date} onChange={set('date')} required />
        </div>
        <div className="min-w-0">
          <label className="label">Km no painel</label>
          <input className="input-field font-mono" type="text" inputMode="numeric" value={form.odometer} onChange={set('odometer')}
            placeholder="Opcional" maxLength={9} />
        </div>
        {form.category === 'combustivel' && (
          <div className="min-w-0">
            <label className="label">Litros</label>
            <input className="input-field font-mono text-right" type="text" inputMode="decimal" value={form.liters} onChange={set('liters')}
              placeholder="Opcional" />
          </div>
        )}
      </div>
      <p className="text-[11px] text-ink-500 -mt-2">
        Km em cada lançamento → custo por km. No abastecimento, com os litros → consumo médio.
      </p>

      <div className={`grid grid-cols-1 gap-3 items-start ${compact ? '' : 'sm:grid-cols-2'}`}>
        <div className="min-w-0">
          <label className="label">Observações <span className="text-ink-400 font-normal normal-case">(opcional)</span></label>
          <textarea className="input-field resize-y" rows={2} maxLength={2000} value={form.notes} onChange={set('notes')}
            placeholder="Ex.: oficina, garantia até…" />
        </div>
        <div className="min-w-0">
          <label className="label">Anexo <span className="text-ink-400 font-normal normal-case">(imagem ou PDF, até 5 MB)</span></label>
          {currentFile ? (
            <div className="flex items-center gap-3 p-2 rounded-xl border border-ink-200 bg-white">
              <div className="w-10 h-10 rounded-lg bg-ink-100 flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-ink-500" />
              </div>
              <p className="text-sm font-semibold truncate flex-1 min-w-0">{currentFile}</p>
              <button type="button" onClick={() => { setFile(null); setRemoveFile(!!expense?.file_path); }}
                className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 text-ink-400 hover:text-negative hover:bg-red-50"
                aria-label="Tirar anexo" title="Tirar anexo">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] border border-dashed border-ink-300 rounded-xl text-sm font-bold text-ink-700 hover:bg-ink-50 cursor-pointer transition-colors">
              <Paperclip className="w-4 h-4" /> Anexar nota ou recibo
              <input type="file" accept={RECEIPT_ACCEPT} onChange={pickFile} className="sr-only" />
            </label>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 bg-red-50 border border-negative text-negative text-sm rounded-xl">{error}</div>
      )}

      {expense && confirmDelete && (
        <div className="px-3 py-3 rounded-xl bg-red-50 border border-negative/30 space-y-2">
          <p className="text-sm text-ink-700">Excluir esta despesa{expense.file_path ? ' e o anexo' : ''}? Não dá pra desfazer.</p>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setConfirmDelete(false)} className="btn-ghost min-h-[44px] flex-1 sm:flex-none">Voltar</button>
            <button type="button" disabled={busy} onClick={() => run(() => loanService.removeExpense(expense))}
              className="btn-danger min-h-[44px] flex-1 sm:flex-none disabled:opacity-60">
              Excluir
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 pt-1">
        {expense && !confirmDelete && (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 rounded-lg text-sm font-semibold text-ink-500 hover:text-negative">
            <Trash2 className="w-4 h-4" /> Excluir despesa
          </button>
        )}
        <div className="grid grid-cols-2 sm:flex gap-2 sm:ml-auto">
          <button type="button" onClick={onCancel} className="btn-ghost min-h-[44px] sm:min-w-[120px]">Cancelar</button>
          <button type="submit" disabled={busy} className="btn-primary min-h-[44px] sm:min-w-[140px] disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Salvar'}
          </button>
        </div>
      </div>
    </form>
  );
}

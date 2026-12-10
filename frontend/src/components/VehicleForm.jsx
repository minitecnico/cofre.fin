import { useState } from 'react';
import { Loader2, Search, Trash2, X } from 'lucide-react';
import Select from './Select';
import FipeLookup from './FipeLookup';
import { vehicleService } from '../services/vehicles';
import { BR_UFS, IPVA_CALENDARS } from '../constants/ipva';
import { normalizePlate, isValidPlate } from '../utils/vehicle';
import { parseAmount, formatCurrency } from '../utils/format';

const TEXT_FIELDS = ['brand', 'model', 'fuel', 'color', 'renavam', 'notes'];

/**
 * Cadastro/edição do veículo. "Buscar na Tabela FIPE" preenche marca, modelo,
 * ano e o preço (e guarda os códigos pra atualizar o preço depois).
 *
 * Sem <form>: a consulta FIPE (com busca e Enter) fica no meio dos campos e
 * não pode disparar o salvar.
 *
 * @param {object|null} vehicle - null = novo
 * @param {string|null} loanGroupId - novo veículo já nasce ligado a este empréstimo
 */
export default function VehicleForm({ vehicle, loanGroupId = null, onSaved, onCancel, onDeleted }) {
  const [form, setForm] = useState(() => ({
    plate: vehicle?.plate || '',
    uf: vehicle?.uf || '',
    brand: vehicle?.brand || '',
    model: vehicle?.model || '',
    model_year: vehicle?.model_year ? String(vehicle.model_year) : '',
    fuel: vehicle?.fuel || '',
    color: vehicle?.color || '',
    renavam: vehicle?.renavam || '',
    ipva_due: vehicle?.ipva_due || '',
    notes: vehicle?.notes || '',
  }));
  // Campos da FIPE: só mudam quando a pessoa usa a consulta
  const [fipe, setFipe] = useState(null);
  const [showFipe, setShowFipe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const hasCalendar = Object.values(IPVA_CALENDARS).some((y) => y[form.uf]);
  const fipeValue = fipe ? fipe.fipe_value : vehicle?.fipe_value;

  function applyFipe(result, codes) {
    setForm((f) => ({
      ...f,
      brand: result.Marca,
      model: result.Modelo,
      model_year: result.AnoModelo === 32000 ? '' : String(result.AnoModelo),
      fuel: result.Combustivel,
    }));
    setFipe({
      fipe_type: codes.type, fipe_brand: codes.brand, fipe_model: codes.model, fipe_year: codes.year,
      fipe_code: result.CodigoFipe,
      fipe_value: parseAmount(String(result.Valor).replace(/[^\d.,]/g, '')),
      fipe_reference: result.MesReferencia?.trim() || null,
    });
    setShowFipe(false);
  }

  async function save() {
    const plate = normalizePlate(form.plate);
    if (plate && !isValidPlate(plate)) return setError('Placa inválida. Ex.: ABC1D23 ou ABC1234.');
    const renavam = form.renavam.replace(/\D/g, '');
    if (renavam && (renavam.length < 9 || renavam.length > 11)) return setError('RENAVAM tem de 9 a 11 números.');
    const year = form.model_year ? Number(form.model_year) : null;
    if (year != null && !(year >= 1900 && year <= 2100)) return setError('Ano do modelo inválido.');
    if (!plate && !form.brand.trim() && !form.model.trim()) return setError('Informe pelo menos a placa ou o modelo.');

    const fields = {
      plate: plate || null,
      uf: form.uf || null,
      model_year: year,
      ipva_due: form.ipva_due || null,
      ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, form[k].trim() || null])),
      renavam: renavam || null,
      ...(fipe || {}),
      ...(!vehicle && loanGroupId ? { installment_group_id: loanGroupId } : {}),
    };

    setBusy(true);
    setError(null);
    try {
      onSaved(await vehicleService.save(fields, vehicle?.id));
    } catch (err) {
      setError(err.message || 'Não foi possível salvar. Tente de novo.');
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await vehicleService.remove(vehicle.id);
      onDeleted?.();
    } catch (err) {
      setError(err.message || 'Não foi possível excluir. Tente de novo.');
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <p className="font-display font-bold">{vehicle ? 'Editar veículo' : 'Cadastrar veículo'}</p>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className="label">Placa</label>
          <input className="input-field font-mono uppercase" value={form.plate} maxLength={8}
            onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value.toUpperCase() }))}
            placeholder="ABC1D23" autoCapitalize="characters" autoCorrect="off" />
        </div>
        <div className="min-w-0">
          <Select label="Estado (UF)" value={form.uf} onChange={(uf) => setForm((f) => ({ ...f, uf }))}
            options={BR_UFS} placeholder="Onde é emplacado" />
        </div>
      </div>

      {/* Tabela FIPE */}
      <div className="rounded-2xl border border-hairline-light p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display font-bold text-sm">Tabela FIPE</p>
            <p className="text-xs text-ink-500">
              {fipeValue != null
                ? `Preço guardado: ${formatCurrency(fipeValue)}`
                : 'Preenche marca, modelo, ano e o preço de mercado.'}
            </p>
          </div>
          <button type="button" onClick={() => setShowFipe((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900 min-h-[44px] px-2 rounded-lg flex-shrink-0">
            {showFipe ? <><X className="w-4 h-4" /> Fechar</> : <><Search className="w-4 h-4" /> Buscar</>}
          </button>
        </div>
        {showFipe && <FipeLookup compact onUse={applyFipe} />}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="min-w-0">
          <label className="label">Marca</label>
          <input className="input-field" value={form.brand} onChange={set('brand')} maxLength={100} placeholder="Ex.: Chevrolet" />
        </div>
        <div className="min-w-0">
          <label className="label">Modelo</label>
          <input className="input-field" value={form.model} onChange={set('model')} maxLength={200} placeholder="Ex.: Onix 1.0 LT" />
        </div>
        <div className="min-w-0">
          <label className="label">Ano do modelo</label>
          <input className="input-field" type="text" inputMode="numeric" value={form.model_year} onChange={set('model_year')} maxLength={4} placeholder="Ex.: 2024" />
        </div>
        <div className="min-w-0">
          <label className="label">Combustível</label>
          <input className="input-field" value={form.fuel} onChange={set('fuel')} maxLength={40} placeholder="Ex.: Flex" />
        </div>
        <div className="min-w-0">
          <label className="label">Cor</label>
          <input className="input-field" value={form.color} onChange={set('color')} maxLength={40} placeholder="Ex.: Prata" />
        </div>
        <div className="min-w-0">
          <label className="label">RENAVAM</label>
          <input className="input-field font-mono" type="text" inputMode="numeric" value={form.renavam} onChange={set('renavam')} maxLength={11} placeholder="Só números" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
      <div className="min-w-0">
        <label className="label">Vencimento do IPVA <span className="text-ink-400 font-normal normal-case">(opcional)</span></label>
        <input className="input-field min-w-0" type="date" value={form.ipva_due} onChange={set('ipva_due')} />
        <p className="text-[11px] text-ink-500 mt-1.5">
          {hasCalendar
            ? 'O Cofre já sabe o calendário deste estado pelo final da placa. Preencha só se a sua data for outra.'
            : 'O Cofre ainda não tem o calendário deste estado. Informe a data que a Sefaz divulgar.'}
        </p>
      </div>

      <div className="min-w-0">
        <label className="label">Observações <span className="text-ink-400 font-normal normal-case">(opcional)</span></label>
        <textarea className="input-field resize-y" rows={2} maxLength={2000} value={form.notes} onChange={set('notes')}
          placeholder="Ex.: chassi, seguradora, revisão a cada 10 mil km…" />
      </div>
      </div>

      {error && (
        <div className="px-4 py-3 bg-red-50 border border-negative text-negative text-sm rounded-xl">{error}</div>
      )}

      {vehicle && onDeleted && confirmDelete && (
        <div className="px-3 py-3 rounded-xl bg-red-50 border border-negative/30 space-y-2">
          <p className="text-sm text-ink-700">Excluir este veículo? Despesas e documentos só dele vão junto; os do empréstimo continuam. Não dá pra desfazer.</p>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setConfirmDelete(false)} className="btn-ghost min-h-[44px] flex-1 sm:flex-none">Voltar</button>
            <button type="button" disabled={busy} onClick={remove} className="btn-danger min-h-[44px] flex-1 sm:flex-none disabled:opacity-60">Excluir</button>
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2 pt-1">
        {vehicle && onDeleted && !confirmDelete && (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2 rounded-lg text-sm font-semibold text-ink-500 hover:text-negative">
            <Trash2 className="w-4 h-4" /> Excluir veículo
          </button>
        )}
        <div className="grid grid-cols-2 sm:flex gap-2 sm:ml-auto">
          <button type="button" onClick={onCancel} className="btn-ghost min-h-[44px] sm:min-w-[120px]">Cancelar</button>
          <button type="button" onClick={save} disabled={busy} className="btn-primary min-h-[44px] sm:min-w-[140px] disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Salvar'}
          </button>
        </div>
      </div>
    </div>
  );
}

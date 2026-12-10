import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, Pencil, RefreshCw, Loader2, CalendarClock, ExternalLink, Landmark, ChevronRight } from 'lucide-react';
import { vehicleService } from '../services/vehicles';
import { fipeService } from '../services/fipe';
import { formatCurrency, formatDate, parseAmount } from '../utils/format';
import { formatPlate, ipvaInfo } from '../utils/vehicle';

/**
 * Ficha resumida do veículo: dados, preço FIPE (com "Atualizar", que reconsulta
 * pelos códigos guardados) e o próximo vencimento do IPVA pelo final da placa.
 * Com `openTo`, o botão do canto leva à gestão do veículo em vez de Editar.
 */
export default function VehicleCard({ vehicle, onEdit, onChange, showLoanLink = true, openTo = null }) {
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const ipva = ipvaInfo(vehicle);
  const title = [vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Veículo';
  const canRefresh = vehicle.fipe_type && vehicle.fipe_brand && vehicle.fipe_model && vehicle.fipe_year;

  async function refreshFipe() {
    setRefreshing(true);
    setError(null);
    try {
      const r = await fipeService.price(vehicle.fipe_type, vehicle.fipe_brand, vehicle.fipe_model, vehicle.fipe_year);
      onChange(await vehicleService.save({
        fipe_value: parseAmount(String(r.Valor).replace(/[^\d.,]/g, '')),
        fipe_reference: r.MesReferencia?.trim() || null,
        fipe_code: r.CodigoFipe,
      }, vehicle.id));
    } catch (err) {
      setError(err.message || 'Não foi possível atualizar o preço.');
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="feature-card p-5 md:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-accent flex items-center justify-center flex-shrink-0">
            <Car className="w-5 h-5 text-ink-950" strokeWidth={2.25} />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base md:text-lg font-bold leading-tight break-words">{title}</p>
            <p className="text-xs text-ink-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              {vehicle.plate && (
                <span className="px-2 py-0.5 rounded-md border border-ink-300 bg-white font-mono font-bold text-ink-900 tracking-wider">
                  {formatPlate(vehicle.plate)}
                </span>
              )}
              {[vehicle.uf, vehicle.model_year, vehicle.fuel, vehicle.color].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        {openTo ? (
          <Link to={openTo} className="btn-pill-sm whitespace-nowrap flex-shrink-0 inline-flex items-center gap-1">
            Gestão <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        ) : onEdit && (
          <button type="button" onClick={onEdit}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900 min-h-[44px] px-2 rounded-lg flex-shrink-0">
            <Pencil className="w-4 h-4" /> Editar
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* FIPE */}
        <div className="rounded-2xl border border-hairline-light bg-white p-4 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] uppercase tracking-widest font-bold text-ink-500">Tabela FIPE</p>
            {canRefresh && (
              <button type="button" onClick={refreshFipe} disabled={refreshing} aria-label="Atualizar preço FIPE" title="Atualizar preço"
                className="w-8 h-8 -m-1.5 rounded-lg flex items-center justify-center text-ink-500 hover:bg-ink-100 disabled:opacity-60">
                {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              </button>
            )}
          </div>
          <p className="font-display text-lg font-bold tabular-nums mt-1 break-words">
            {vehicle.fipe_value != null ? formatCurrency(vehicle.fipe_value) : '—'}
          </p>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {vehicle.fipe_value != null
              ? [vehicle.fipe_reference && `Ref. ${vehicle.fipe_reference}`, vehicle.fipe_code].filter(Boolean).join(' · ')
              : 'Em Editar, busque o modelo na Tabela FIPE.'}
          </p>
        </div>

        {/* IPVA */}
        <div className="rounded-2xl border border-hairline-light bg-white p-4 min-w-0">
          <p className="text-[10px] uppercase tracking-widest font-bold text-ink-500 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" /> IPVA
          </p>
          {!ipva ? (
            <p className="text-[11px] text-ink-500 mt-1.5">Informe a placa e o estado para ver o vencimento.</p>
          ) : ipva.unknown ? (
            <>
              <p className="text-sm text-ink-700 mt-1.5">Calendário de {ipva.ufName} ainda não está no Cofre.</p>
              <a href={ipva.searchUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-ink-900 mt-1 min-h-[32px]">
                Consultar na Sefaz <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          ) : (
            <>
              <p className={`font-display text-lg font-bold tabular-nums mt-1 ${ipva.days < 0 ? 'text-ink-400' : ipva.days <= 15 ? 'text-negative' : ''}`}>
                {formatDate(ipva.date, 'numeric')}
              </p>
              <p className={`text-[11px] mt-0.5 ${ipva.days >= 0 && ipva.days <= 15 ? 'text-negative font-semibold' : 'text-ink-500'}`}>
                {ipva.days < 0 ? 'Já venceu' : ipva.days === 0 ? 'Vence hoje' : `Faltam ${ipva.days} ${ipva.days === 1 ? 'dia' : 'dias'}`}
                {ipva.manual ? ' · data informada' : ` · final ${vehicle.plate.slice(-1)}`}
              </p>
              {ipva.note && <p className="text-[11px] text-ink-500 mt-1">{ipva.note}</p>}
              {ipva.source && (
                <a href={ipva.source} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-500 hover:text-ink-900 mt-1">
                  Fonte oficial <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </>
          )}
        </div>
      </div>

      {(vehicle.renavam || vehicle.notes) && (
        <dl className="text-sm space-y-1.5">
          {vehicle.renavam && (
            <div className="flex gap-2"><dt className="text-ink-500">RENAVAM</dt><dd className="font-mono font-semibold">{vehicle.renavam}</dd></div>
          )}
          {vehicle.notes && <dd className="text-ink-700 whitespace-pre-wrap break-words">{vehicle.notes}</dd>}
        </dl>
      )}

      {showLoanLink && vehicle.installment_group_id && (
        <Link to="/recurring?tab=loan" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900 min-h-[44px]">
          <Landmark className="w-4 h-4" /> Financiado — ver empréstimo, despesas e documentos
        </Link>
      )}

      {error && <p className="text-sm text-negative font-medium">{error}</p>}
    </div>
  );
}

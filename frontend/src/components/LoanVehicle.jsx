import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, Loader2, Unlink, ChevronRight } from 'lucide-react';
import VehicleCard from './VehicleCard';
import VehicleForm from './VehicleForm';
import { vehicleService } from '../services/vehicles';
import { formatPlate } from '../utils/vehicle';

/**
 * Aba Veículo do empréstimo: a ficha do carro financiado (a mesma de Veículos).
 * Sem vínculo: cadastra um novo já ligado ou liga um que já existe.
 */
export default function LoanVehicle({ groupId }) {
  const [vehicle, setVehicle] = useState(undefined); // undefined = carregando
  const [free, setFree] = useState([]); // veículos sem empréstimo, pra vincular
  const [mode, setMode] = useState(null); // null | 'form'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function load() {
    try {
      const [mine, all] = await Promise.all([vehicleService.byLoan(groupId), vehicleService.list()]);
      setVehicle(mine);
      setFree(all.filter((v) => !v.installment_group_id));
    } catch (err) {
      setError(err.message);
      setVehicle(null);
    }
  }
  useEffect(() => { load(); }, [groupId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message || 'Não foi possível concluir. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  if (vehicle === undefined) return <div className="h-40 bg-ink-100 animate-pulse rounded-2xl" />;

  if (mode === 'form') {
    return (
      <VehicleForm
        vehicle={vehicle}
        loanGroupId={groupId}
        onSaved={(v) => { setVehicle(v); setMode(null); }}
        onCancel={() => setMode(null)}
        onDeleted={() => { setMode(null); load(); }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {vehicle ? (
        <>
          <VehicleCard vehicle={vehicle} onEdit={() => setMode('form')} onChange={setVehicle} showLoanLink={false} />
          <Link to={`/veiculos/${vehicle.id}`} className="btn-accent w-full min-h-[48px]">
            Abrir gestão do veículo <ChevronRight className="w-4 h-4" />
          </Link>
          <p className="text-xs text-ink-500 text-center -mt-2">Gastos, gráficos, consumo e documentos do carro.</p>
          <button type="button" disabled={busy} onClick={() => run(() => vehicleService.setLoan(vehicle.id, null))}
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] text-sm font-semibold text-ink-500 hover:text-ink-900 disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unlink className="w-4 h-4" />} Desvincular deste empréstimo
          </button>
          <p className="text-xs text-ink-500 text-center -mt-2">O veículo continua em Veículos.</p>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-500">
            Empréstimo de carro ou moto? Cadastre o veículo para ter placa, RENAVAM, preço FIPE e vencimento do IPVA junto das parcelas.
            Não é veículo? Ignore esta aba.
          </p>
          <button type="button" onClick={() => setMode('form')} className="btn-accent w-full min-h-[48px]">
            Cadastrar veículo deste empréstimo
          </button>

          {free.length > 0 && (
            <div className="rounded-2xl border border-hairline-light p-4 space-y-2">
              <p className="font-display font-bold text-sm">Ou vincule um já cadastrado</p>
              <ul className="space-y-1.5">
                {free.map((v) => (
                  <li key={v.id}>
                    <button type="button" disabled={busy} onClick={() => run(() => vehicleService.setLoan(v.id, groupId))}
                      className="w-full flex items-center gap-3 px-3 min-h-[44px] bg-ink-50 rounded-xl text-left hover:bg-ink-100 disabled:opacity-60">
                      <span className="text-sm font-semibold truncate flex-1 min-w-0">
                        {[v.brand, v.model].filter(Boolean).join(' ') || 'Veículo'}
                        {v.plate && <span className="font-mono text-ink-500"> · {formatPlate(v.plate)}</span>}
                      </span>
                      <Link2 className="w-4 h-4 text-ink-500 flex-shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {error && <p className="text-sm text-negative font-medium">{error}</p>}
    </div>
  );
}

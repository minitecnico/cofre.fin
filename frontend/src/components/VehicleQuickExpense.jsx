import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Car } from 'lucide-react';
import { ExpenseForm } from './LoanExpenses';
import { vehicleService } from '../services/vehicles';
import { formatPlate } from '../utils/vehicle';

/**
 * Gasto do veículo pelo botão "+": escolhe o carro e lança na gestão dele.
 * Fica fora das despesas do mês, dos cartões e do saldo (loan_expenses).
 * Estando na página de um veículo, ele já vem escolhido.
 */
export default function VehicleQuickExpense({ onSaved, onCancel }) {
  const { pathname } = useLocation();
  const [vehicles, setVehicles] = useState(null);
  const [vehicleId, setVehicleId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    vehicleService.list().then((list) => {
      setVehicles(list);
      const fromUrl = pathname.match(/^\/veiculos\/([0-9a-f-]{36})/)?.[1];
      const pick = list.find((v) => v.id === fromUrl) || (list.length === 1 ? list[0] : null);
      setVehicleId(pick?.id || null);
    }).catch((err) => { setError(err.message); setVehicles([]); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (vehicles === null) return <div className="h-40 bg-ink-100 animate-pulse rounded-2xl" />;

  if (vehicles.length === 0) {
    return (
      <div className="text-center py-6 space-y-3">
        {error && <p className="text-sm text-negative">{error}</p>}
        <p className="text-sm text-ink-500">Cadastre um veículo para lançar os gastos dele.</p>
        <Link to="/veiculos" onClick={onCancel} className="btn-accent inline-flex min-h-[44px]">
          <Car className="w-4 h-4" /> Ir para Veículos
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {vehicles.length > 1 && (
        <div>
          <label className="label">Veículo</label>
          <div className="flex flex-wrap gap-2">
            {vehicles.map((v) => {
              const active = vehicleId === v.id;
              return (
                <button key={v.id} type="button" aria-pressed={active} onClick={() => setVehicleId(v.id)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-full border text-xs font-semibold transition-colors ${
                    active ? 'border-ink-900 bg-ink-900 text-white' : 'border-ink-200 bg-white text-ink-700 hover:border-ink-400'
                  }`}>
                  <Car className="w-3.5 h-3.5" />
                  {v.model || v.brand || 'Veículo'}
                  {v.plate && <span className="font-mono opacity-70">{formatPlate(v.plate)}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {vehicleId ? (
        <ExpenseForm key={vehicleId} scope={{ vehicleId }} expense={null} onDone={onSaved} onCancel={onCancel} compact
          title={vehicles.length === 1 ? `Gasto · ${vehicles[0].model || vehicles[0].brand || 'Veículo'}` : 'Novo gasto do veículo'} />
      ) : (
        <p className="text-sm text-ink-500">Escolha o veículo.</p>
      )}

      <p className="text-[11px] text-ink-500">
        Vai para a gestão do veículo — não entra nas despesas do mês, nos cartões nem no saldo.
      </p>
    </div>
  );
}

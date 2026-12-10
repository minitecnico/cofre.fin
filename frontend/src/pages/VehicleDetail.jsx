import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Car, LayoutDashboard, Receipt, Paperclip, Settings2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import VehicleCard from '../components/VehicleCard';
import VehicleForm from '../components/VehicleForm';
import LoanExpenses from '../components/LoanExpenses';
import LoanReceipts from '../components/LoanReceipts';
import { CategoryChart } from '../components/Charts';
import { vehicleService } from '../services/vehicles';
import { loanService } from '../services';
import { LOAN_EXPENSE_CATEGORIES } from '../constants';
import { formatCurrency } from '../utils/format';
import { formatPlate, vehicleStats } from '../utils/vehicle';

const TABS = [
  { id: 'resumo', label: 'Resumo', icon: LayoutDashboard },
  { id: 'despesas', label: 'Despesas', icon: Receipt },
  { id: 'documentos', label: 'Documentos', icon: Paperclip },
  { id: 'dados', label: 'Dados', icon: Settings2 },
];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_LONG = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// Hex dos tokens do tailwind (o Recharts não lê classes) — mesmos do Charts.jsx
const TRACK = '#f4f4f5';
const AXIS = '#a1a1aa';
const BAR = '#257de0'; // série única: 1º slot da paleta categórica validada

/**
 * Gestão do veículo (/veiculos/:id): resumo com indicadores e gráficos, as
 * despesas (com km e litros), os documentos e a ficha. Se o veículo for
 * financiado, despesas e documentos lançados no empréstimo aparecem aqui também.
 */
export default function VehicleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === searchParams.get('aba')) ? searchParams.get('aba') : 'resumo';
  const setTab = (t) => setSearchParams(t === 'resumo' ? {} : { aba: t }, { replace: true });

  const [vehicle, setVehicle] = useState(undefined); // undefined = carregando, null = não achou
  const [expenses, setExpenses] = useState(null);
  const [error, setError] = useState(null);
  const scope = useMemo(() => ({ vehicleId: id }), [id]);

  useEffect(() => {
    vehicleService.get(id).then(setVehicle).catch((err) => { setError(err.message); setVehicle(null); });
    loanService.listExpenses({ vehicleId: id }).then(setExpenses).catch((err) => setError(err.message));
  }, [id]);

  const stats = useMemo(() => (expenses ? vehicleStats(expenses) : null), [expenses]);
  const byCategory = useMemo(() => {
    if (!expenses) return [];
    const sums = {};
    for (const e of expenses) sums[e.category] = (sums[e.category] || 0) + Number(e.amount);
    return LOAN_EXPENSE_CATEGORIES.filter((c) => sums[c.value])
      .map((c) => ({ categoryId: c.value, name: c.label, color: c.color, total: sums[c.value] }))
      .sort((a, b) => b.total - a.total);
  }, [expenses]);

  if (vehicle === undefined) {
    return <div className="space-y-4"><div className="h-10 w-48 bg-ink-100 animate-pulse rounded-xl" /><div className="h-64 bg-ink-100 animate-pulse rounded-2xl" /></div>;
  }
  if (!vehicle) {
    return (
      <div className="feature-card p-10 text-center space-y-3">
        <p className="font-display text-lg font-bold">Veículo não encontrado</p>
        {error && <p className="text-sm text-negative">{error}</p>}
        <Link to="/veiculos" className="btn-primary inline-flex">Voltar para Veículos</Link>
      </div>
    );
  }

  const title = [vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Veículo';

  return (
    <div className="space-y-4 md:space-y-6">
      <div data-tour="page-header">
        <Link to="/veiculos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-500 hover:text-ink-900 min-h-[44px] -mt-2">
          <ArrowLeft className="w-4 h-4" /> Veículos
        </Link>
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
            <Car className="w-5 h-5 md:w-6 md:h-6 text-ink-950" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold leading-tight tracking-tight break-words">{title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-500">
              {vehicle.plate && (
                <span className="px-2 py-0.5 rounded-md border border-ink-300 bg-white font-mono font-bold text-ink-900 tracking-wider">
                  {formatPlate(vehicle.plate)}
                </span>
              )}
              {[vehicle.uf, vehicle.model_year, vehicle.color].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto -mx-1 px-1 pb-1 scrollbar-hide">
        {TABS.map(({ id: t, label, icon: Icon }) => {
          const active = tab === t;
          return (
            <button key={t} type="button" onClick={() => setTab(t)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-full text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                active ? 'bg-ink-950 text-white' : 'bg-surface-soft text-ink-700 hover:bg-ink-200'}`}>
              <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {error && <div className="px-4 py-3 bg-red-50 border border-negative text-negative text-sm rounded-xl">{error}</div>}

      {tab === 'resumo' && (
        <div className="space-y-4 md:space-y-6">
          {!stats ? (
            <div className="h-32 bg-ink-100 animate-pulse rounded-2xl" />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="Gasto total" value={formatCurrency(stats.total)} hint={`${expenses.length} ${expenses.length === 1 ? 'lançamento' : 'lançamentos'}`} />
              <Stat label="Média por mês" value={formatCurrency(stats.avgMonthly)} hint={`Últimos 30 dias: ${formatCurrency(stats.last30)}`} />
              <Stat label="Custo por km" value={stats.costPerKm != null ? formatCurrency(stats.costPerKm) : '—'}
                hint={stats.kmDriven > 0 ? `${stats.kmDriven.toLocaleString('pt-BR')} km registrados` : 'Informe o km nos lançamentos'} />
              <Stat label="Consumo médio" value={stats.kmPerLiter != null ? `${stats.kmPerLiter.toFixed(1).replace('.', ',')} km/l` : '—'}
                hint={stats.pricePerLiter != null ? `Litro médio ${formatCurrency(stats.pricePerLiter)}` : 'Abastecimentos com km e litros'} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <VehicleCard vehicle={vehicle} onEdit={() => setTab('dados')} onChange={setVehicle} />
            <CategoryChart data={byCategory} subtitle="Todos os lançamentos" />
          </div>

          <div className="card-flat p-4 md:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-base md:text-lg font-bold tracking-tight">Gastos mês a mês</h3>
                <p className="text-[11px] md:text-xs text-ink-500">Últimos 12 meses</p>
              </div>
              {stats && (
                <p className="text-[11px] text-ink-500">
                  Total no período <b className="text-ink-900 tabular-nums">{formatCurrency(stats.monthly.reduce((a, m) => a + m.total, 0), { compact: true })}</b>
                </p>
              )}
            </div>
            {!stats ? (
              <div className="h-[220px] bg-ink-100 animate-pulse rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.monthly.map((m) => ({ ...m, label: MONTHS[Number(m.month.slice(5, 7)) - 1] }))}
                  margin={{ top: 6, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke={TRACK} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: AXIS }} tickLine={false} axisLine={false} interval={0} />
                  <YAxis tickFormatter={(v) => formatCurrency(v, { compact: true })} tick={{ fontSize: 10, fill: AXIS }} tickLine={false} axisLine={false} width={56} />
                  <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<MonthTip />} />
                  <Bar dataKey="total" name="Gastos" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {vehicle.fipe_value != null && stats && stats.total > 0 && (
            <p className="text-xs text-ink-500 text-center">
              Os gastos lançados equivalem a <b className="text-ink-900">{Math.round((stats.total / Number(vehicle.fipe_value)) * 100)}%</b> do valor FIPE do veículo.
            </p>
          )}
        </div>
      )}

      {tab === 'despesas' && (
        <div className="card-flat p-4 md:p-6 max-w-4xl">
          <LoanExpenses scope={scope} onChange={setExpenses} />
        </div>
      )}

      {tab === 'documentos' && <div className="max-w-4xl"><LoanReceipts scope={scope} /></div>}

      {tab === 'dados' && (
        <div className="card-flat p-4 md:p-6 max-w-4xl">
          <VehicleForm
            vehicle={vehicle}
            onSaved={(v) => { setVehicle(v); setTab('resumo'); }}
            onCancel={() => setTab('resumo')}
            onDeleted={() => navigate('/veiculos', { replace: true })}
          />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-hairline-light bg-white p-4 min-w-0">
      <p className="text-[10px] uppercase tracking-widest font-bold text-ink-500">{label}</p>
      <p className="font-display text-lg md:text-xl font-bold tabular-nums mt-1 break-words">{value}</p>
      {hint && <p className="text-[11px] text-ink-500 mt-0.5">{hint}</p>}
    </div>
  );
}

function MonthTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { month, total } = payload[0].payload;
  return (
    <div className="rounded-xl bg-white shadow-soft-lg border border-ink-100 px-3 py-2">
      <p className="text-[11px] font-semibold text-ink-900">{MONTHS_LONG[Number(month.slice(5, 7)) - 1]} {month.slice(0, 4)}</p>
      <p className="text-[11px] font-mono font-semibold text-ink-900 mt-0.5">{formatCurrency(total)}</p>
    </div>
  );
}

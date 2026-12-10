import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Car, Plus, Search } from 'lucide-react';
import Modal from '../components/Modal';
import VehicleCard from '../components/VehicleCard';
import VehicleForm from '../components/VehicleForm';
import FipeLookup from '../components/FipeLookup';
import { vehicleService } from '../services/vehicles';

const TABS = [
  { id: 'meus', label: 'Meus veículos', icon: Car },
  { id: 'fipe', label: 'Tabela FIPE', icon: Search },
];

/**
 * Veículos: os carros/motos (cada um abre a gestão em /veiculos/:id — gastos,
 * gráficos, documentos, ficha) e a consulta à Tabela FIPE.
 */
export default function Vehicles() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('aba') === 'fipe' ? 'fipe' : 'meus';
  const setTab = (id) => setSearchParams(id === 'meus' ? {} : { aba: id });

  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  async function load() {
    try {
      setVehicles(await vehicleService.list());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  const replace = (v) => setVehicles((vs) => vs.map((x) => (x.id === v.id ? v : x)));

  return (
    <div className="space-y-4 md:space-y-6">
      <div data-tour="page-header">
        <p className="text-[10px] md:text-xs uppercase tracking-widest text-ink-500 font-semibold">Seus carros e motos</p>
        <h1 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold mt-1 leading-tight tracking-tight flex items-center gap-2 md:gap-3">
          <Car className="w-7 h-7 md:w-10 md:h-10 flex-shrink-0 text-accent" strokeWidth={2.25} />
          <span>Veículos</span>
        </h1>
        <p className="text-sm md:text-base text-ink-500 mt-1">
          Dados do veículo, preço na Tabela FIPE e vencimento do IPVA pelo final da placa.
        </p>
      </div>

      <nav className="flex gap-1 overflow-x-auto -mx-1 px-1 pb-1 scrollbar-hide">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button key={id} type="button" onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] rounded-full text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                active ? 'bg-ink-950 text-white' : 'bg-surface-soft text-ink-700 hover:bg-ink-200'}`}>
              <Icon className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} />
              <span>{label}</span>
              {id === 'meus' && vehicles.length > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${active ? 'bg-accent text-ink-950' : 'bg-white text-ink-700'}`}>
                  {vehicles.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {tab === 'fipe' ? (
        <>
          <FipeLookup />
          <p className="text-[11px] text-ink-400 text-center">
            Dados da Tabela FIPE via API pública (parallelum.com.br). Valores são referência de mercado, não oferta de compra.
          </p>
        </>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="px-4 py-3 bg-red-50 border border-negative text-negative text-sm rounded-xl">{error}</div>
          )}

          {loading ? (
            <div className="h-40 bg-ink-100 animate-pulse rounded-2xl" />
          ) : vehicles.length === 0 ? (
            <div className="feature-card p-10 md:p-16 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-surface-soft flex items-center justify-center">
                <Car className="w-7 h-7 text-ink-500" />
              </div>
              <p className="font-display text-lg font-bold">Nenhum veículo cadastrado</p>
              <p className="text-sm text-ink-500 mt-1 max-w-md mx-auto">
                Cadastre a placa e o estado para acompanhar o IPVA, e busque o modelo na Tabela FIPE para saber quanto ele vale.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {vehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} onChange={replace} openTo={`/veiculos/${v.id}`} />
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button type="button" onClick={() => setCreating(true)} className="btn-accent w-full sm:w-auto min-h-[44px] flex-shrink-0">
              <Plus className="w-4 h-4" strokeWidth={2.5} /> Cadastrar veículo
            </button>
            <p className="text-xs text-ink-500 text-center sm:text-left">
            Carro financiado? Na aba Veículo do empréstimo (Recorrências → Empréstimos) você liga o veículo às parcelas.
            </p>
          </div>
        </div>
      )}

      <Modal isOpen={creating} onClose={() => setCreating(false)} title="Novo veículo">
        {creating && (
          <VehicleForm
            vehicle={null}
            onSaved={(v) => navigate(`/veiculos/${v.id}`)}
            onCancel={() => setCreating(false)}
          />
        )}
      </Modal>
    </div>
  );
}

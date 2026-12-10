import { IPVA_CALENDARS, BR_UFS } from '../constants/ipva';
import { todayISO } from './format';

/** "abc-1d23" → "ABC1D23" (formato guardado no banco). */
export function normalizePlate(input) {
  return (input || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
}

/** Placa antiga (AAA9999) ou Mercosul (AAA9A99). */
export const isValidPlate = (plate) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate);

/** "ABC1234" → "ABC-1234"; Mercosul fica sem hífen. */
export function formatPlate(plate) {
  if (!plate) return '';
  return /^[A-Z]{3}[0-9]{4}$/.test(plate) ? `${plate.slice(0, 3)}-${plate.slice(3)}` : plate;
}

/** Dias de hoje até 'YYYY-MM-DD' (negativo = já passou), sem fuso. */
function daysUntil(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const [ty, tm, td] = todayISO().split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000);
}

/**
 * Próximo vencimento do IPVA do veículo.
 * - `ipva_due` digitado à mão vence o calendário;
 * - senão, o calendário da UF pelo final da placa (ano atual ou o seguinte já publicado);
 * - sem nenhum dos dois: `{ unknown: true, searchUrl }` pra consultar na Sefaz.
 * @returns {null | { date, days, note?, source?, manual?, year? } | { unknown: true, ufName, searchUrl }}
 */
export function ipvaInfo(vehicle) {
  if (vehicle.ipva_due) return { date: vehicle.ipva_due, days: daysUntil(vehicle.ipva_due), manual: true };
  if (!vehicle.uf || !vehicle.plate) return null;

  const final = Number(vehicle.plate.slice(-1));
  const thisYear = Number(todayISO().slice(0, 4));
  for (const year of [thisYear, thisYear + 1]) {
    const cal = IPVA_CALENDARS[year]?.[vehicle.uf];
    if (!cal) continue;
    const date = cal.dates[final];
    // Já passou e o do ano seguinte saiu? Mostra o próximo.
    if (daysUntil(date) < 0 && IPVA_CALENDARS[year + 1]?.[vehicle.uf]) continue;
    return { date, days: daysUntil(date), note: cal.note, source: cal.source, year };
  }

  const ufName = BR_UFS.find((u) => u.value === vehicle.uf)?.name || vehicle.uf;
  const year = Number(todayISO().slice(5, 7)) >= 10 ? thisYear + 1 : thisYear;
  return {
    unknown: true,
    ufName,
    searchUrl: `https://www.google.com/search?q=${encodeURIComponent(`calendário IPVA ${year} ${ufName} final de placa site:gov.br`)}`,
  };
}

/**
 * Números da gestão do veículo a partir das despesas lançadas.
 * - Mês a mês: os 12 meses até o atual (meses sem gasto entram com zero).
 * - Custo por km: gasto desde a 1ª leitura de km ÷ km rodado entre a menor e a maior leitura.
 * - Consumo (km/l): entre o 1º e o último abastecimento com km e litros; os litros
 *   do 1º não contam (são os que rodaram ANTES dele) — método do tanque cheio, aproximado.
 */
export function vehicleStats(expenses) {
  const total = expenses.reduce((a, e) => a + Number(e.amount), 0);

  const today = todayISO();
  const [ty, tm] = today.split('-').map(Number);
  const monthly = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(ty, tm - 1 - i, 1);
    monthly.push({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, total: 0 });
  }
  const byMonth = Object.fromEntries(monthly.map((m) => [m.month, m]));
  for (const e of expenses) {
    const m = byMonth[e.date.slice(0, 7)];
    if (m) m.total += Number(e.amount);
  }

  // Média mensal desde o 1º lançamento (no mínimo 1 mês)
  const first = expenses.reduce((min, e) => (!min || e.date < min ? e.date : min), null);
  const monthsSpan = first
    ? Math.max(1, (ty - Number(first.slice(0, 4))) * 12 + (tm - Number(first.slice(5, 7))) + 1)
    : 1;

  const withKm = expenses.filter((e) => e.odometer != null).sort((a, b) => a.odometer - b.odometer);
  const kmNow = withKm.length ? withKm[withKm.length - 1].odometer : null;
  const kmDriven = withKm.length >= 2 ? kmNow - withKm[0].odometer : 0;
  let costPerKm = null;
  if (kmDriven > 0) {
    const since = withKm.reduce((min, e) => (e.date < min ? e.date : min), withKm[0].date);
    costPerKm = expenses.filter((e) => e.date >= since).reduce((a, e) => a + Number(e.amount), 0) / kmDriven;
  }

  const fills = expenses.filter((e) => e.category === 'combustivel' && e.odometer != null && e.liters != null)
    .sort((a, b) => a.odometer - b.odometer);
  let kmPerLiter = null;
  if (fills.length >= 2) {
    const liters = fills.slice(1).reduce((a, e) => a + Number(e.liters), 0);
    const km = fills[fills.length - 1].odometer - fills[0].odometer;
    if (liters > 0 && km > 0) kmPerLiter = km / liters;
  }
  const fuelWithLiters = expenses.filter((e) => e.category === 'combustivel' && e.liters != null);
  const litersTotal = fuelWithLiters.reduce((a, e) => a + Number(e.liters), 0);
  const pricePerLiter = litersTotal > 0 ? fuelWithLiters.reduce((a, e) => a + Number(e.amount), 0) / litersTotal : null;

  const last30 = (() => {
    const d = new Date(ty, tm - 1, Number(today.slice(8, 10)) - 30);
    const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return expenses.filter((e) => e.date > from && e.date <= today).reduce((a, e) => a + Number(e.amount), 0);
  })();

  return { total, monthly, avgMonthly: total / monthsSpan, last30, kmNow, kmDriven, costPerKm, kmPerLiter, pricePerLiter };
}
